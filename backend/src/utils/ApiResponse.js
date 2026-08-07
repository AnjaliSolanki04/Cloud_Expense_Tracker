/**
 * Uniform success envelope: { success, message, data, meta? }.
 *
 * Every endpoint responds through this helper so the frontend can rely on a
 * single response shape (and interceptors can handle errors generically).
 */
const ApiResponse = {
  send(res, { statusCode = 200, message = 'OK', data = null, meta = undefined }) {
    const body = { success: true, message, data };
    if (meta) body.meta = meta;
    return res.status(statusCode).json(body);
  },

  created(res, message, data) {
    return ApiResponse.send(res, { statusCode: 201, message, data });
  },
};

module.exports = ApiResponse;
