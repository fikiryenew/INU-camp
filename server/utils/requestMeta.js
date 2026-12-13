/** Extract the request metadata stored with audit records. */
function requestMeta(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent') || null,
  };
}

module.exports = { requestMeta };
