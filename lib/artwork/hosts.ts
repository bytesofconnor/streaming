/**
 * Hosts that have actually appeared on watchonvseebox poster fields,
 * plus ESPN and Wikimedia. next/image will only optimize these.
 * A new catalog host still gets recorded and shown with a plain image.
 */
export const IMAGE_HOSTS = [
  "image.tmdb.org",
  "www.themoviedb.org",
  "a.espncdn.com",
  "upload.wikimedia.org",
  "m.media-amazon.com",
  "images.pluto.tv",
  "ftmain.cachefly.net",
  "images.cdn.prd.api.discomax.com",
  "img1.hulu.com",
  "img2.hulu.com",
  "img3.hulu.com",
  "imageservice.disco.peacocktv.com",
  "dfwfis.prod.dtvcdn.com",
  "static.cwtv.com",
  "gn-imgx.fubo.tv",
  "disney.images.edge.bamgrid.com",
  "stz1.imgix.net",
  "v2-images.crackle.com",
  "img.flixhq.to",
  "img2.static-ottera.com",
] as const;

const HOSTS = new Set<string>(IMAGE_HOSTS);

export function isImageHost(hostname: string) {
  return HOSTS.has(hostname);
}

/** The TMDB CDN size in a catalog URL is a rendition. original is the largest of that same file. */
export function largestKnownUrl(url: string): string {
  const match = url.match(/^https:\/\/(?:image\.tmdb\.org|www\.themoviedb\.org)\/t\/p\/[^/]+\/([^?#]+)/);
  if (!match) return url;
  return `https://image.tmdb.org/t/p/original/${match[1]}`;
}
