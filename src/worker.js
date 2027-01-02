const PRIMARY_HOST = 'pipsqueak-peril.shafe.dev';
const REDIRECT_HOSTS = new Set(['ps-peril.shafe.dev', 'wheek-havoc.shafe.dev']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (REDIRECT_HOSTS.has(url.hostname)) {
      url.hostname = PRIMARY_HOST;
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
