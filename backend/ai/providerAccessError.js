class ProviderAccessError extends Error {
  constructor(status) {
    super(status === 401
      ? "The AI service could not authenticate with the provider. Contact the platform administrator."
      : "The AI provider denied access to this request. Contact the platform administrator.");
    this.status = status;
  }
}

module.exports = { ProviderAccessError };
