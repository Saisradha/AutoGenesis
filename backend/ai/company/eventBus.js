const { loadCompanyState, saveCompanyState } = require("./memory");

/**
 * Event-Driven Event Bus for Agent Communication.
 * Handles: TaskCreated, TaskAssigned, TaskStarted, TaskCompleted, NeedReview, NeedTesting, BugFound, BugFixed, DeployStarted, DeploySucceeded, NeedApproval.
 */
class EventBus {
  constructor(projectId, sseCallback) {
    this.projectId = projectId;
    this.sseCallback = sseCallback;
  }

  /**
   * Publish a message to the internal event bus.
   */
  publish(eventType, senderId, senderName, details = {}) {
    const timestamp = new Date().toISOString();
    const eventObj = {
      id: `ev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      type: eventType,
      senderId,
      senderName,
      details,
      timestamp,
    };

    // Load company state to persist event
    const state = loadCompanyState(this.projectId);
    if (!state.eventLogs) state.eventLogs = [];
    state.eventLogs.push(eventObj);

    // Sync to general company message logs for legacy feed compatibility
    if (!state.messages) state.messages = [];
    state.messages.push({
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      fromId: senderId,
      fromName: senderName,
      fromRole: senderId,
      to: "All",
      type: "event",
      content: `[Event: ${eventType}] ${details.message || JSON.stringify(details)}`,
      timestamp,
    });

    saveCompanyState(this.projectId, state);

    // Send SSE live update
    if (this.sseCallback) {
      this.sseCallback("event_bus", `[${eventType}] ${details.message || ""}`, {
        event: eventObj,
        companyState: state
      });
    }

    console.log(`[EventBus] [${eventType}] from ${senderName}:`, details);
    return eventObj;
  }
}

module.exports = EventBus;
