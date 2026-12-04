// ship.js — one job: the survey skiff SS Lumen. Position, velocity, fuel
// and the thrust that spends it. No drawing and no input here, only the
// physics of flying it.

export const SHIP = {
  thrustAccel: 260, // world units per second squared
  maxSpeed: 540,
  drag: 0.10, // gentle stabiliser drag, per second
  thrustFuelPerSecond: 4,
  maxFuel: 100,
  turnRate: 5.2, // radians per second when steering by keys
};

export function createShip() {
  return {
    x: 620, y: 0, // parked beside Haven Station at the start
    vx: 0, vy: 0,
    heading: Math.PI / 2,
    fuel: 100,
    thrusting: false,
    targetId: null, // autopilot target body id
    waypoint: null, // {x, y} clicked point in space
  };
}

// One physics step. `keys` is {up,down,left,right} booleans; the ship also
// follows its autopilot target or waypoint when one is set.
export function stepShip(ship, keys, dt, autopilot) {
  ship.thrusting = false;
  let ax = 0;
  let ay = 0;

  // Keyboard thrust steers the heading and fires the main engine.
  if (keys.left) ship.heading -= SHIP.turnRate * dt;
  if (keys.right) ship.heading += SHIP.turnRate * dt;
  if (keys.up) {
    ax += Math.cos(ship.heading) * SHIP.thrustAccel;
    ay += Math.sin(ship.heading) * SHIP.thrustAccel;
    ship.thrusting = true;
  }
  if (keys.down) {
    ax -= Math.cos(ship.heading) * SHIP.thrustAccel * 0.6;
    ay -= Math.sin(ship.heading) * SHIP.thrustAccel * 0.6;
    ship.thrusting = true;
  }

  // Autopilot: point at the target and burn toward it, easing off close in.
  // It burns in pulses — up to a cruise speed, then coasts while drag
  // bleeds it off — so a long crossing does not drink the whole tank:
  // fuel is the route decision.
  if (autopilot && !keys.up && !keys.down) {
    const dx = autopilot.x - ship.x;
    const dy = autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 70) {
      const want = Math.atan2(dy, dx);
      let turn = want - ship.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      ship.heading += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, turn));
      const speed = Math.hypot(ship.vx, ship.vy);
      const cruise = 430 * Math.min(1, dist / 900);
      if (speed < cruise * 0.5) ship.autopilotBurn = true;
      if (speed > cruise) ship.autopilotBurn = false;
      if (ship.autopilotBurn) {
        const slow = Math.min(1, dist / 420);
        ax += Math.cos(ship.heading) * SHIP.thrustAccel * slow;
        ay += Math.sin(ship.heading) * SHIP.thrustAccel * slow;
        ship.thrusting = true;
      }
    }
  }

  if (ship.thrusting) {
    if (ship.fuel <= 0) {
      ship.thrusting = false; // dry tanks: the ship only drifts
    } else {
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuelPerSecond * dt);
    }
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return ship;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
