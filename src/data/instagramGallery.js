// Usar archivos autorizados. Las imágenes locales pueden guardarse en public/redes/instagram/.
// Cada publicación: { url, type: 'image' | 'reel' | 'carousel' | 'post', image: { src, alt, width, height } }.
// avatar usa el mismo formato de imagen. stats contiene { label, value } y updatedAt es YYYY-MM-DD.
export const INSTAGRAM_GALLERY = {
  name: 'Typica Café Tostaduría',
  avatar: null,
  bio: null,
  stats: [],
  updatedAt: null,
  posts: [
    { url: 'https://www.instagram.com/reel/DgIZ39mq277/', type: 'reel', image: null },
    { url: 'https://www.instagram.com/reel/DgLrSevnoEy/', type: 'reel', image: null },
    { url: 'https://www.instagram.com/p/DgM8rGyCUx5/', type: 'post', image: null },
    { url: 'https://www.instagram.com/p/DgUoXzHOSTG/', type: 'post', image: null },
    { url: 'https://www.instagram.com/reel/DMtZtLZgzo7/', type: 'reel', image: null },
  ],
}

const postUrl = /^https:\/\/www\.instagram\.com\/(?:p|reel)\/[\w-]+\/?(?:[?#].*)?$/

export const INSTAGRAM_POSTS = [...new Map(INSTAGRAM_GALLERY.posts
  .filter((post) => postUrl.test(post.url))
  .map((post) => [post.url.split(/[?#]/)[0].replace(/\/$/, ''), post])).values()]
