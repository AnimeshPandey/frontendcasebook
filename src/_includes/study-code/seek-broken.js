// createPreview(env) runs the small picture above a seek bar. move(time) is called
// as the finger moves and release() when it lets go. env.load(name) fetches a
// sheet and resolves when it is in: 'all' is a blurry sheet of the whole video,
// one tile every 40 s; 0, 1, 2… are sharp, one tile every 10 s, 12 to a sheet.
// env.show({ time, from, tile }) draws the box, from: null while there is no
// picture, and env.show(null) closes it. env.seek(time) moves the video, which
// is env.duration seconds long.
function createPreview(env) {
  return {
    move(time) {
      env.seek(time);
      const sheet = Math.floor(time / 120);
      env.load(sheet).then(() => env.show({ time, from: sheet, tile: Math.floor(time / 10) % 12 }));
    },
    release() {},
  };
}
