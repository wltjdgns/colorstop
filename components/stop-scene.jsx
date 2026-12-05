const SS_TILT = 0.88;
const SS_TILT_MIN = 0.5;
const SS_PICK_Y = 0.42;

let SS_support = null;
function SS_canUse3D() {
  if (SS_support !== null) return SS_support;
  SS_support = false;
  if (typeof THREE === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    SS_support = !!gl;
    if (gl && gl.getExtension('WEBGL_lose_context')) gl.getExtension('WEBGL_lose_context').loseContext();
  } catch (e) {
    SS_support = false;
  }
  return SS_support;
}

function SS_markTexture(colors) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = `800 52px ${colors.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colors.mark;
  ctx.fillText('?', 32, 36);
  return new THREE.CanvasTexture(c);
}

// Hats tell colours apart without hue: cone, block, ball, tall cap, ring, diamond.
function SS_hatGeometries() {
  return [
    null,
    new THREE.ConeGeometry(0.2, 0.42, 16).translate(0, 0.2, 0),
    new THREE.BoxGeometry(0.34, 0.22, 0.34).translate(0, 0.1, 0),
    new THREE.SphereGeometry(0.16, 16, 12).translate(0, 0.14, 0),
    new THREE.CylinderGeometry(0.14, 0.14, 0.36, 16).translate(0, 0.17, 0),
    new THREE.TorusGeometry(0.17, 0.06, 10, 24).translate(0, 0.2, 0),
    new THREE.OctahedronGeometry(0.21).translate(0, 0.2, 0),
  ];
}

function SS_createWorld(canvas, colors, model) {
  const g = model.g;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const owned = [];
  const own = x => { owned.push(x); return x; };
  const col = c => new THREE.Color(c);

  scene.add(new THREE.HemisphereLight(col(colors.sky), col(colors.ground), 0.55));
  const sun = new THREE.DirectionalLight(col(colors.sun), 0.5);
  sun.position.set(-3, 10, 6);
  scene.add(sun);

  const lambert = c => own(new THREE.MeshLambertMaterial({ color: col(c) }));
  const plane = (x0, z0, x1, z1, mat, y) => {
    const m = new THREE.Mesh(own(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2)), mat);
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    scene.add(m);
    return m;
  };
  const wide = g.half + 6;
  plane(-wide, g.top - 3, wide, -2.1, lambert(colors.road), -0.02);
  plane(-wide, -2.1, wide, -0.5, lambert(colors.platform), -0.02);
  plane(-g.w / 2, -0.5, g.w / 2, g.h - 0.5, lambert(colors.lot), 0);
  plane(-wide, SC_BUS_Z + 0.75, wide, SC_BUS_Z + 0.8, lambert(colors.roadLine), -0.01);

  const lines = [];
  for (let x = 1; x < g.w; x++) lines.push(x - g.w / 2, 0.005, -0.5, x - g.w / 2, 0.005, g.h - 0.5);
  for (let z = 1; z < g.h; z++) lines.push(-g.w / 2, 0.005, z - 0.5, g.w / 2, 0.005, z - 0.5);
  const lineGeo = own(new THREE.BufferGeometry());
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  scene.add(new THREE.LineSegments(lineGeo, own(new THREE.LineBasicMaterial({ color: col(colors.lotLine) }))));

  const dummy = new THREE.Object3D();
  const walls = model.state.cells.reduce((a, v, i) => (v === StopRules.WALL ? a.concat(i) : a), []);
  if (walls.length) {
    const wallMesh = own(new THREE.InstancedMesh(own(new THREE.BoxGeometry(0.94, 0.34, 0.94)), lambert(colors.wall), walls.length));
    walls.forEach((i, k) => { dummy.position.set(SC_cellX(g, i), 0.17, SC_cellZ(g, i)); dummy.updateMatrix(); wallMesh.setMatrixAt(k, dummy.matrix); });
    scene.add(wallMesh);
  }

  const pads = own(new THREE.InstancedMesh(own(new THREE.CylinderGeometry(0.4, 0.42, 0.06, 24)), lambert(colors.pad), 7));
  scene.add(pads);
  let padSlots = -1;
  const placePads = slots => {
    padSlots = slots;
    for (let k = 0; k < slots; k++) { dummy.position.set(SC_padX(k, slots), 0.03, SC_PAD_Z); dummy.updateMatrix(); pads.setMatrixAt(k, dummy.matrix); }
    pads.count = slots;
    pads.instanceMatrix.needsUpdate = true;
  };

  // People: one instance per part; hidden people get a grey shirt, no hat and a "?" card.
  const N = SC_MAX_FIG;
  const mkInst = (geo, mat) => { const m = own(new THREE.InstancedMesh(own(geo), mat, N)); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const white = col(colors.sun), black = col(colors.ink), tint = new THREE.Color();
  const shirts = colors.shirts.map(col);
  const bodies = mkInst(new THREE.CylinderGeometry(0.19, 0.27, 0.46, 16).translate(0, 0.23, 0), own(new THREE.MeshLambertMaterial()));
  for (let i = 0; i < N; i++) bodies.setColorAt(i, white);
  const heads = mkInst(new THREE.SphereGeometry(0.16, 16, 12).translate(0, 0.6, 0), lambert(colors.skin));
  const hatMat = lambert(colors.hat);
  const hats = SS_hatGeometries().map(geo => (geo ? mkInst(geo, hatMat) : null));
  const markMat = own(new THREE.MeshBasicMaterial({ map: own(SS_markTexture(colors)), transparent: true, depthTest: false }));
  const marks = mkInst(new THREE.PlaneGeometry(0.42, 0.42), markMat);
  marks.renderOrder = 3;
  const markQuat = new THREE.Quaternion();

  // Buses: one at the stop, two behind, up to three leaving.
  const busBody = own(new THREE.BoxGeometry(SC_BUS_LEN, 0.5, 0.95).translate(0, 0.33, 0));
  const busRoof = own(new THREE.BoxGeometry(SC_BUS_LEN - 0.1, 0.06, 0.85).translate(0, 0.61, 0));
  const busWin = own(new THREE.BoxGeometry(0.3, 0.26, 0.97).translate(-SC_BUS_LEN / 2 + 0.25, 0.42, 0));
  const wheelGeo = own(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 14).rotateX(Math.PI / 2));
  const seatGeo = own(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16));
  const roofMat = lambert(colors.sun), winMat = lambert(colors.window), wheelMat = lambert(colors.wheel), seatMat = lambert(colors.seat);
  const signGeos = SS_hatGeometries();
  signGeos.forEach(x => x && own(x));
  const buses = Array.from({ length: 6 }, () => {
    const group = new THREE.Group();
    const mat = own(new THREE.MeshLambertMaterial());
    group.add(new THREE.Mesh(busBody, mat), new THREE.Mesh(busRoof, roofMat), new THREE.Mesh(busWin, winMat));
    for (const [x, z] of [[-0.7, 0.45], [0.7, 0.45], [-0.7, -0.45], [0.7, -0.45]]) { const w = new THREE.Mesh(wheelGeo, wheelMat); w.position.set(x, 0.15, z); group.add(w); }
    const seats = [0, 1, 2].map(k => { const s = new THREE.Mesh(seatGeo, seatMat); s.position.set((k - 1) * 0.66, 0.65, 0); group.add(s); return s; });
    const signs = signGeos.map(geo => { if (!geo) return null; const s = new THREE.Mesh(geo, hatMat); s.position.set(-SC_BUS_LEN / 2 + 0.25, 0.64, 0); s.scale.setScalar(1.3); s.visible = false; group.add(s); return s; });
    group.visible = false;
    scene.add(group);
    return { group, mat, seats, signs, color: 0 };
  });

  const counts = new Int32Array(8);
  function figure(x, y, z, color, scale, hidden, lit) {
    const k = counts[0];
    if (k >= N) return;
    counts[0]++;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    bodies.setMatrixAt(k, dummy.matrix);
    heads.setMatrixAt(k, dummy.matrix);
    if (hidden) tint.copy(shirts[0]);
    else if (lit) tint.copy(shirts[color]).lerp(white, 0.12);
    else tint.copy(shirts[color]).lerp(black, 0.22);
    bodies.setColorAt(k, tint);
    if (hidden) {
      const j = counts[7]++;
      dummy.position.set(x, y + 0.62 * scale, z);
      dummy.quaternion.copy(markQuat);
      dummy.updateMatrix();
      marks.setMatrixAt(j, dummy.matrix);
      return;
    }
    const j = counts[color]++;
    dummy.position.set(x, y + 0.72 * scale, z);
    dummy.updateMatrix();
    hats[color].setMatrixAt(j, dummy.matrix);
  }

  let busN = 0;
  function bus(x, z, scale, color, seated) {
    const b = buses[busN++];
    if (!b) return;
    b.group.visible = true;
    b.group.position.set(x, 0, z);
    b.group.scale.setScalar(scale);
    if (b.color !== color) {
      b.color = color;
      b.mat.color.copy(shirts[color]);
      for (let k = 1; k <= 6; k++) b.signs[k].visible = k === color;
    }
    for (let k = 0; k < 3; k++) b.seats[k].visible = k >= seated;
  }

  function frame() {
    const m = model;
    if (padSlots !== m.shown.slots) placePads(m.shown.slots);
    counts.fill(0);
    SC_eachFigure(m, figure);
    bodies.count = heads.count = counts[0];
    for (let c = 1; c <= 6; c++) { hats[c].count = counts[c]; hats[c].instanceMatrix.needsUpdate = true; }
    marks.count = counts[7];
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = marks.instanceMatrix.needsUpdate = true;
    bodies.instanceColor.needsUpdate = true;
    busN = 0;
    SC_eachBus(m, bus);
    for (let k = busN; k < buses.length; k++) buses[k].group.visible = false;
    renderer.render(scene, camera);
  }

  // Orthographic camera tilted toward the stop; the frustum hugs the world's box.
  const corner = new THREE.Vector3();
  let cellPts = new Float32Array(0), rectW = 1, rectH = 1;
  const box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  function aim(tilt) {
    const cz = (g.top + g.bottom) / 2;
    camera.position.set(0, 30 * Math.cos(tilt), cz + 30 * Math.sin(tilt));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, cz);
    camera.updateMatrixWorld();
    box.x0 = box.y0 = Infinity;
    box.x1 = box.y1 = -Infinity;
    for (const X of [-g.half, g.half]) for (const Z of [g.top, g.bottom]) for (const Y of [0, 1.1]) {
      corner.set(X, Y, Z).applyMatrix4(camera.matrixWorldInverse);
      box.x0 = Math.min(box.x0, corner.x); box.x1 = Math.max(box.x1, corner.x); box.y0 = Math.min(box.y0, corner.y); box.y1 = Math.max(box.y1, corner.y);
    }
  }

  // The flattest tilt that still lets the width set the scale: tall boards on tall screens get taller rows, so
  // figures overlap the row behind them less; wide screens get the full tilt.
  function resize(width, height) {
    rectW = Math.max(1, width);
    rectH = Math.max(1, height);
    renderer.setSize(rectW, rectH, false);
    const pad = 0.15, aspect = rectW / rectH;
    let tilt = SS_TILT_MIN;
    for (; tilt < SS_TILT; tilt += 0.02) {
      aim(tilt);
      if ((box.x1 - box.x0 + 2 * pad) / aspect >= box.y1 - box.y0 + 2 * pad) break;
    }
    aim(Math.min(tilt, SS_TILT));
    markQuat.copy(camera.quaternion);
    let hw = (box.x1 - box.x0) / 2 + pad, hh = (box.y1 - box.y0) / 2 + pad;
    if (hw / hh > aspect) hh = hw / aspect; else hw = hh * aspect;
    const mx = (box.x0 + box.x1) / 2, my = (box.y0 + box.y1) / 2;
    Object.assign(camera, { left: mx - hw, right: mx + hw, top: my + hh, bottom: my - hh });
    camera.updateProjectionMatrix();
    cellPts = new Float32Array(g.w * g.h * 2);
    for (let i = 0; i < g.w * g.h; i++) {
      corner.set(SC_cellX(g, i), SS_PICK_Y, SC_cellZ(g, i)).project(camera);
      cellPts[2 * i] = (corner.x + 1) / 2 * rectW;
      cellPts[2 * i + 1] = (1 - corner.y) / 2 * rectH;
    }
  }
  const project = (x, y, z, r) => { corner.set(x, y, z).project(camera); return [r.left + (corner.x + 1) / 2 * rectW, r.top + (1 - corner.y) / 2 * rectH]; };

  // The passenger whose figure centre is nearest the tap on screen, within about half a cell.
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
    const cell = Math.hypot(cellPts[2] - cellPts[0], cellPts[3] - cellPts[1]) || 20;
    let best = -1, bestD = (cell * 0.62) ** 2;
    const cells = model.state.cells;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] < 1 || cells[i] > 6) continue;
      const d = (cellPts[2 * i] - x) ** 2 + (cellPts[2 * i + 1] - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function regions() {
    const r = canvas.getBoundingClientRect();
    const box = list => {
      const ps = list.map(([x, y, z]) => project(x, y, z, r));
      return { left: Math.min(...ps.map(p => p[0])), right: Math.max(...ps.map(p => p[0])), top: Math.min(...ps.map(p => p[1])), bottom: Math.max(...ps.map(p => p[1])) };
    };
    const slots = model.shown.slots;
    const bx0 = g.busX - SC_BUS_LEN / 2, bx1 = g.next2 + (SC_BUS_LEN * SC_SMALL) / 2;
    return {
      bus: box([[bx0, 0, SC_BUS_Z + 0.5], [bx1, 0, SC_BUS_Z + 0.5], [bx0, 1.1, SC_BUS_Z - 0.5], [bx1, 1.1, SC_BUS_Z - 0.5]]),
      slots: box([[SC_padX(0, slots) - 0.4, 0, SC_PAD_Z + 0.4], [SC_padX(slots - 1, slots) + 0.4, 0, SC_PAD_Z + 0.4], [SC_padX(0, slots) - 0.4, 0.9, SC_PAD_Z - 0.4]]),
      lot: box([[-g.w / 2, 0, -0.5], [g.w / 2, 0, g.h - 0.5]]),
    };
  }

  function dispose() {
    owned.forEach(x => x.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return { frame, resize, dispose, pick, regions, screenOf: i => { const r = canvas.getBoundingClientRect(); return [r.left + cellPts[2 * i], r.top + cellPts[2 * i + 1]]; } };
}

function StopScene({ modelRef, width, height, onFail, apiRef }) {
  const canvasRef = React.useRef(null);
  const worldRef = React.useRef(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    let world, raf, alive = true, last = null;
    try {
      world = SS_createWorld(canvas, SC_readColors(), modelRef.current);
    } catch (e) {
      console.warn('3D 화면을 만들 수 없어 2D 로 바꿉니다:', e.message);
      onFail();
      return;
    }
    worldRef.current = world;
    apiRef.current = { kind: '3d', pick: world.pick, regions: world.regions, screenOf: world.screenOf };
    world.resize(canvas.clientWidth, canvas.clientHeight);
    const lost = e => { e.preventDefault(); alive = false; onFail(); };
    canvas.addEventListener('webglcontextlost', lost);
    const loop = now => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const m = modelRef.current;
      SC_advance(m, last === null ? 0 : now - last);
      last = now;
      world.frame();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      worldRef.current = null;
      if (apiRef.current && apiRef.current.kind === '3d') apiRef.current = null;
      world.dispose();
    };
  }, []);

  React.useEffect(() => { if (worldRef.current) worldRef.current.resize(width, height); }, [width, height]);

  return <canvas ref={canvasRef} data-stop-scene style={{ display: 'block', width, height, touchAction: 'manipulation' }} />;
}

Object.assign(window, { StopScene: React.memo(StopScene), SS_canUse3D });
