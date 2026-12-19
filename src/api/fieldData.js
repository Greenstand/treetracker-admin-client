import { authAxios } from './httpClient';

const FIELD_DATA_ROOT = process.env.REACT_APP_FIELD_DATA_API_ROOT;

async function get(path) {
  const { data } = await authAxios.get(`${FIELD_DATA_ROOT}/${path}`);
  return data;
}

export default {
  async getSessionIdByReferenceId(referenceId) {
    const { raw_captures } = await get(
      `raw-captures?reference_id=${referenceId}`
    );
    return raw_captures?.[0]?.session_id || null;
  },

  getSession(sessionId) {
    return get(`session/${sessionId}`);
  },

  async getCapturesBySession(sessionId) {
    const { raw_captures, query } = await get(
      `raw-captures?session_id=${sessionId}&limit=200`
    );
    return { captures: raw_captures, count: query.count };
  },
};
