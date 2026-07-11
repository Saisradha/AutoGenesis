/**
 * SSE Event Stream helper for streaming tokens and execution steps to the client.
 */
function sendSSEEvent(res, type, payload) {
  res.write(`data: ${JSON.stringify({ type, ...payload })}\n\n`);
}

module.exports = {
  sendSSEEvent,
};
