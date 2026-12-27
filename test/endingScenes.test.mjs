// The scenes at the end of both games (known_bugs CA392–CA396): src/endgame.ts, endgame/slideRender.ts and
// gameMovie.ts run whole on a stand-in page with a virtual clock (support/fakePage.mjs). Expected
// order and times come from CE: fallout2-ce endgame.cc / game_movie.cc, fallout1-ce endgame.cc.
import { page } from './support/fakePage.mjs' // first: the game modules need its window
import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'

const { playMovie, playSlideshow } = await import('../js/endgame.js')
const { createOverlay, removeOverlay, showStaticSlide } = await import('../js/endgame/slideRender.js')
const { GAME_MOVIE_FADE_IN, MOVIE_DERRICK, gameMoviePlay } = await import('../js/gameMovie.js')
const { scriptingState } = await import('../js/scripting.js')
const { getGlobalVar, setGlobalVar } = await import('../js/globalVars.js')
const { setGame } = await import('../js/gameProfile.js')
const { services } = await import('../js/state/services.js')
const { uiState } = await import('../js/state/uiState.js')
const { UIMode } = await import('../js/uiMode.js')
const { F1_GVAR_CALM_REBELS_2 } = await import('../js/fo1/endgame.js')
const Events = await import('../js/events.js')

const what = () => page.log.map((l) => l.what)
const timeOf = (w) => page.log.find((l) => l.what === w)?.at
const slidesUp = () => page.byId('endgame-overlay') !== null
const isBlack = (e) => e.style.background === '#000' && e.style.opacity === '1'

beforeEach(() => {
    page.reset()
    setGame('dh2')
    uiState.uiMode = UIMode.none
    services.audioEngine = { stopMusic() {}, playMusic() {}, playSound: () => null }
})

/** Runs one slide with the narrator `voice`; the ms until it is over. */
async function slideMs(voice) {
    const start = page.now()
    let end = null
    void showStaticSlide('art/intrface/x.png', voice, createOverlay()).then(() => (end = page.now()))
    await page.run(60000)
    removeOverlay()
    assert.notEqual(end, null, 'the slide stays up for ever')
    return end - start
}

// CE endgame.cc endgameEndingRenderStaticScene: load the speech, paletteFadeTo(_cmap),
// inputPauseForTocks(500), endgameEndingVoiceOverReset (start it), wait for its end.
test('CA392: the narrator starts after the fade-in, and a slide with a short speech ends', async () => {
    page.lengths = { nar_x: 0.4 } // over before a fade-in of 500 ms would be
    const start = page.now()
    const ms = await slideMs('nar_x')
    assert.ok(timeOf('play nar_x') - start >= 1000, `speech started after ${timeOf('play nar_x') - start} ms`)
    assert.ok(ms >= 1900 && ms < 2200, `${ms} ms`) // 500 in, 500 pause, 400 speech, 500 out
})

// CE: delay = 3000 without speech and subtitles
test('CA392: a slide without a playable narrator ends after 3 s', async () => {
    const missing = await slideMs('nar_x')
    assert.ok(missing >= 4500 && missing < 4800, `missing file: ${missing} ms`)
    page.lengths = { nar_x: 10 }
    page.refusePlay = true
    const refused = await slideMs('nar_x')
    assert.ok(refused >= 4500 && refused < 4800, `play() refused: ${refused} ms`)
})

// fallout1-ce endgame.cc endgame_exit: palette_fade_to(cmap); endgame_slideshow then sets
// GVAR_CALM_REBELS_2 = 0, which v13cave.int waits for.
test("CA393: Fallout 1's slides end with the picture back after the script's gfade_out", async () => {
    setGame('dh1')
    page.files['games/dh1/lut/lst/art_intrface.json'] = '[]'
    setGlobalVar(F1_GVAR_CALM_REBELS_2, 1)
    const black = document.createElement('div')
    black.style.opacity = '1'
    scriptingState.fadeOverlay = page.body.appendChild(black)
    let over = false
    void playSlideshow().then(() => (over = true))
    await page.run(2000)
    assert.ok(slidesUp())
    assert.equal(black.style.opacity, '1', 'still black behind the slides')
    await page.run(600000)
    assert.ok(over && !slidesUp())
    assert.equal(black.style.opacity, '0')
    assert.equal(getGlobalVar(F1_GVAR_CALM_REBELS_2), 0)
    scriptingState.fadeOverlay = null
})

// fallout1-ce endgame.cc endgame_movie runs inside the first call and ends with
// game_user_wants_to_quit = 2, so a second call never happens.
test("CA394: Fallout 1's closing movie plays once, however often it is asked for", async () => {
    setGame('dh1')
    page.lengths = { walkm: 20 }
    void playMovie()
    await page.run(1000)
    void playMovie()
    await page.run(120000)
    void playMovie()
    await page.run(120000)
    assert.deepEqual(what(), ['play walkm', 'end walkm', 'reload'])
})

// encfite.int map_exit_p_proc: play_gmovie(DERRICK), endgame_slideshow, and the next map loads.
// CE opPlayGameMovie returns when the movie is over; DERRICK's flags have no fade-out.
test("CA395: Fallout 2's slides wait for the movie, and nothing black stays over them", async () => {
    page.lengths = { derrick: 60, nar_a: 2 }
    page.files['lut/endgame.json'] = JSON.stringify([
        { gvar: 9001, value: 1, artNum: 1, imagePath: null, voiceOverBaseName: 'nar_a', direction: 1 },
    ])
    setGlobalVar(9001, 1)
    void gameMoviePlay(MOVIE_DERRICK, GAME_MOVIE_FADE_IN)
    void playSlideshow()
    await page.run(30000)
    Events.emit('loadMapPost')
    assert.deepEqual(what(), ['play derrick'])
    assert.ok(!slidesUp(), 'the slides run under the movie')
    await page.run(33000)
    assert.deepEqual(what(), ['play derrick', 'end derrick', 'play nar_a'])
    assert.ok(slidesUp())
    assert.equal(page.body.children.filter(isBlack).length, 0, "the movie's black is still up")
})

// CE game_movie.cc gGameMovieFaded: black until the next map load (map.cc mapLoad → gameMovieFadeOut)
test('CA395: a movie without fade-out still leaves black until the next map load', async () => {
    page.lengths = { derrick: 5 }
    void gameMoviePlay(MOVIE_DERRICK, GAME_MOVIE_FADE_IN)
    await page.run(20000)
    assert.equal(page.body.children.filter(isBlack).length, 1)
    Events.emit('loadMapPost')
    await page.run(1000)
    assert.equal(page.body.children.length, 0)
})

// CE endgame.cc endgameEndingSlideshowWindowInit: isoDisable, given back by …WindowFree
test('CA396: the game and its keys are off while a slide is up, then as before', async () => {
    for (const before of [UIMode.none, UIMode.mainMenu]) {
        uiState.uiMode = before
        page.lengths = { nar_x: 30 }
        let over = false
        void showStaticSlide(null, 'nar_x', createOverlay()).then(() => (over = true))
        await page.run(3000)
        assert.equal(uiState.uiMode, UIMode.movie)
        page.key('Escape')
        assert.equal(uiState.uiMode, UIMode.movie, 'the key that skips the slide still finds the game held')
        await page.run(1000)
        assert.ok(over, 'Escape skips the slide')
        removeOverlay()
        assert.equal(uiState.uiMode, before)
    }
})
