// Docker: το nginx του ίδιου container στέλνει το /api στο API (docker/nginx.conf.template),
// οπότε το image δεν εξαρτάται από το domain του server.
export const environment = {
  production: true,
  apiUrl: '/api',
};
