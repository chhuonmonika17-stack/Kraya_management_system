import api, { crud } from './api';

export default {
  ...crud('/admin/subjects'),
  all: async () => (await api.get('/admin/subjects', { params: { limit: 100 } })).items,
};
