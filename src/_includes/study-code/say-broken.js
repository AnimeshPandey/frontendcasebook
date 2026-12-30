function translatePost(post, target, translate) {
  return {
    text: translate(post.text, post.lang, target),
    lang: post.lang,
    dir: 'ltr',
    from: post.lang,
  };
}
