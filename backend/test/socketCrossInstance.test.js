const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("events");

/**
 * Simulates a shared Redis PubSub channel connecting two independent Socket.IO adapters
 */
class MockRedisPubSubBus extends EventEmitter {
  constructor() {
    super();
    this.channels = new Map();
  }

  createPubClient() {
    return {
      publish: (channel, message) => {
        this.emit("message", channel, message);
      },
    };
  }

  createSubClient() {
    const sub = new EventEmitter();
    this.on("message", (channel, message) => {
      sub.emit("message", channel, message);
    });
    return sub;
  }
}

/**
 * Minimal multi-instance room router implementing the Socket.IO Redis pub/sub protocol
 */
class DistributedRoomRouter {
  constructor(instanceId, bus) {
    this.instanceId = instanceId;
    this.bus = bus;
    this.pub = bus.createPubClient();
    this.sub = bus.createSubClient();
    this.rooms = new Map(); // roomName -> Set of local sockets

    this.sub.on("message", (channel, rawMsg) => {
      const packet = JSON.parse(rawMsg);
      if (packet.sender === this.instanceId) return; // Ignore own echoes
      this._deliverLocal(packet.room, packet.event, packet.data);
    });
  }

  join(room, socketId, onMessage) {
    if (!this.rooms.has(room)) {
      this.rooms.set(room, new Map());
    }
    this.rooms.get(room).set(socketId, onMessage);
  }

  broadcast(room, event, data) {
    // Deliver locally first
    this._deliverLocal(room, event, data);
    // Publish to cluster via Redis PubSub bus
    this.pub.publish("socket.io#autogenesis", JSON.stringify({
      sender: this.instanceId,
      room,
      event,
      data,
    }));
  }

  _deliverLocal(room, event, data) {
    const localClients = this.rooms.get(room);
    if (!localClients) return;
    for (const [, callback] of localClients.entries()) {
      callback(event, data);
    }
  }
}

test("Distributed Socket Events - Cross-Instance Room Broadcasts", async (t) => {
  await t.test("broadcast from instance 1 reaches client connected to instance 2", () => {
    const sharedBus = new MockRedisPubSubBus();
    const router1 = new DistributedRoomRouter("instance_1", sharedBus);
    const router2 = new DistributedRoomRouter("instance_2", sharedBus);

    const receivedOnInstance2 = [];

    // Client connected to server 2 joins generation room
    router2.join("generation:test_broadcast", "client_socket_on_srv2", (event, data) => {
      receivedOnInstance2.push({ event, data });
    });

    // Server 1 emits generation progress
    router1.broadcast("generation:test_broadcast", "generation:progress", {
      stage: "generating_files",
      percent: 45,
    });

    assert.equal(receivedOnInstance2.length, 1);
    assert.equal(receivedOnInstance2[0].event, "generation:progress");
    assert.equal(receivedOnInstance2[0].data.percent, 45);
  });

  await t.test("isolates broadcasts so other rooms do not receive events", () => {
    const sharedBus = new MockRedisPubSubBus();
    const router1 = new DistributedRoomRouter("instance_1", sharedBus);
    const router2 = new DistributedRoomRouter("instance_2", sharedBus);

    const receivedOtherRoom = [];

    // Client connected to a completely different generation room
    router2.join("generation:other_project", "client_socket_different", (event, data) => {
      receivedOtherRoom.push({ event, data });
    });

    // Broadcast targeted to room A
    router1.broadcast("generation:project_a", "generation:complete", { filesCount: 12 });

    assert.equal(receivedOtherRoom.length, 0, "Unrelated room should not receive broadcast");
  });
});
