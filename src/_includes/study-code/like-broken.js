function createLike(send, show, { liked, others }) {
  const flip = () => {
    liked = !liked;
    show({ liked, count: others + (liked ? 1 : 0) });
    send(liked).catch(() => {});
  };
  return {
    tap: flip,
    doubleTap: flip,
    reload(post) {
      liked = post.liked;
      others = post.count;
      show({ liked, count: others + (liked ? 1 : 0) });
    },
  };
}
