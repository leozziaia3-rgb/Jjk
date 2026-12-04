import * as THREE from 'three';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  neckPivot?: THREE.Group;
  headPivot: THREE.Group;
  crestPivot?: THREE.Group;
  tailPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  beakBottomPivot?: THREE.Group;
  wingLPivot?: THREE.Group;
  wingRPivot?: THREE.Group;
  leftArmPivot?: THREE.Group;
  rightArmPivot?: THREE.Group;
  earLPivot?: THREE.Group;
  earRPivot?: THREE.Group;
  jawPivot?: THREE.Group;
  eyelidLPivot?: THREE.Group;
  eyelidRPivot?: THREE.Group;
  extraJetFlame?: THREE.Mesh;
  speedBlurDisc?: THREE.Mesh;
  whirlwindGroup?: THREE.Group;
  setCharred?: (charred: boolean) => void;
  setShocked?: (shocked: boolean) => void;
}

const OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x1a0f0a,
  side: THREE.BackSide,
});

function addToonMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  outlineScale = 1.07,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (outlineScale > 1.0) {
    const outline = new THREE.Mesh(geometry, OUTLINE_MAT);
    outline.scale.setScalar(outlineScale);
    outline.castShadow = false;
    outline.receiveShadow = false;
    mesh.add(outline);
  }
  return mesh;
}

function createTaperedSplineTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusStart: number,
  radiusEnd: number,
): THREE.BufferGeometry {
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const prevT = curve.getTangent(0).normalize();
  const initUp = Math.abs(prevT.z) < 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0);
  let N = new THREE.Vector3().crossVectors(initUp, prevT).normalize();
  let B = new THREE.Vector3().crossVectors(prevT, N).normalize();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPoint(t);
    const T = curve.getTangent(t).normalize();

    if (i > 0) {
      const rotAxis = new THREE.Vector3().crossVectors(prevT, T);
      const axisLen = rotAxis.length();
      if (axisLen > 1e-5) {
        rotAxis.divideScalar(axisLen);
        const angle = Math.acos(THREE.MathUtils.clamp(prevT.dot(T), -1, 1));
        N.applyAxisAngle(rotAxis, angle).normalize();
      }
      B.crossVectors(T, N).normalize();
      prevT.copy(T);
    }

    const r = radiusStart + (radiusEnd - radiusStart) * t;
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const vx = p.x + r * (cos * N.x + sin * B.x);
      const vy = p.y + r * (cos * N.y + sin * B.y);
      const vz = p.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegments, t);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a true 3D cambered, organically curved feather plume along a YZ-plane curve.
 * Maps UV `u` across feather width (center shaft at 0.5) and `v` from quill base (0) to tip (1).
 */
function createSculptedPlumeGeo(
  length: number,
  maxWidth: number,
  maxThickness: number,
  archBack: number,
  archUp = 0.08,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, length * 0.42 + archUp * 0.6, archBack * 0.25),
    new THREE.Vector3(0, length * 0.8 + archUp, archBack * 0.68),
    new THREE.Vector3(0, length, archBack),
  ]);

  const tubularSegments = 12;
  const radialSegments = 10;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const N = new THREE.Vector3(1, 0, 0);
  const B = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPoint(t);
    const T = curve.getTangent(t).normalize();
    B.crossVectors(T, N).normalize();

    const widthScale = Math.max(0.05, 0.22 + 0.78 * Math.sin(Math.pow(t, 0.68) * Math.PI));
    const thickScale = Math.max(0.12, 0.3 + 0.7 * Math.sin(t * Math.PI));
    const w = maxWidth * widthScale;
    const h = maxThickness * thickScale;

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const vx = p.x + w * cos * N.x + h * sin * B.x;
      const vy = p.y + w * cos * N.y + h * sin * B.y;
      const vz = p.z + w * cos * N.z + h * sin * B.z;
      positions.push(vx, vy, vz);
      uvs.push(0.5 + 0.48 * cos, t);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the Roadrunner (El Correcaminos) with feature-film stylized cartoon proportions:
 * sleek arched avian body, slender S-curved neck with cream throat stripe,
 * cheerful golden-iris oval eyes with thin expressive brows, sculpted golden-amber curved beak
 * with pink tongue, 7-plume 3D sculpted crescent crest & upright fanned tail,
 * layered wing plumes, feathered thighs, scaled 3-toed feet, and speed vortex blur.
 */
export function createRoadrunnerModel(
  gradientMap: THREE.DataTexture,
  plumageTex?: THREE.CanvasTexture,
  plumeTex?: THREE.CanvasTexture,
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.88;
  root.add(bodyPivot);

  const blueFeather = new THREE.MeshToonMaterial({
    map: plumageTex ?? null,
    color: plumageTex ? 0xffffff : 0x2563eb,
    gradientMap,
  });
  const plumeMat = new THREE.MeshToonMaterial({
    map: plumeTex ?? null,
    color: plumeTex ? 0xffffff : 0x4f46e5,
    gradientMap,
  });
  const lightBlue = new THREE.MeshToonMaterial({ color: 0x60a5fa, gradientMap });
  const deepIndigo = new THREE.MeshToonMaterial({ color: 0x312e81, gradientMap });
  const creamChest = new THREE.MeshToonMaterial({ color: 0xfef3c7, gradientMap });
  const orangeBeak = new THREE.MeshToonMaterial({ color: 0xfbbf24, gradientMap });
  const lowerBeakMat = new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap });
  const legAmber = new THREE.MeshToonMaterial({ color: 0xfb923c, gradientMap });
  const clawMat = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap });
  const darkMouth = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
  const tonguePink = new THREE.MeshToonMaterial({ color: 0xfb7185, gradientMap });
  const eyeWhite = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap });
  const irisGold = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const pupilBlack = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const glintWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const inkLine = new THREE.MeshBasicMaterial({ color: 0x1a0f0a });

  // 1. Sleek, streamlined aerodynamic avian torso
  const torsoPts = [
    new THREE.Vector2(0.01, -0.56),
    new THREE.Vector2(0.16, -0.43),
    new THREE.Vector2(0.255, -0.18),
    new THREE.Vector2(0.245, 0.08),
    new THREE.Vector2(0.175, 0.34),
    new THREE.Vector2(0.095, 0.50),
    new THREE.Vector2(0.01, 0.57),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(0.82, 0.92, 1.06);
  const torso = addToonMesh(bodyPivot, torsoGeo, blueFeather, 1.07);
  torso.position.set(0, 0.02, 0.02);
  torso.rotation.x = 0.16;

  // Layered Dorsal Shoulder Mantle + Rump Covert Feathers (hero rear view!)
  const mantleGeo = new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  mantleGeo.scale(0.88, 0.58, 1.44);
  const mantle = addToonMesh(bodyPivot, mantleGeo, deepIndigo, 1.05, false);
  mantle.position.set(0, 0.12, 0.04);
  mantle.rotation.x = 0.22;

  const dorsalPlumeGeo = createSculptedPlumeGeo(0.26, 0.068, 0.02, 0.18, 0.03);
  for (let i = -1; i <= 1; i++) {
    const dp = addToonMesh(bodyPivot, dorsalPlumeGeo, i === 0 ? plumeMat : lightBlue, 1.05, false);
    dp.position.set(i * 0.065, 0.12, 0.18);
    dp.rotation.set(1.22, i * 0.16, 0);
  }

  // Sculpted Cream Breast Bib + 7 Pointed Collar Hackle Feathers
  const chestGeo = new THREE.SphereGeometry(0.215, 14, 12);
  chestGeo.scale(0.74, 0.92, 0.65);
  const chest = addToonMesh(bodyPivot, chestGeo, creamChest, 1.0, false);
  chest.position.set(0, -0.01, -0.22);
  chest.rotation.x = 0.24;

  const hackleGeo = new THREE.ConeGeometry(0.046, 0.165, 6);
  for (let i = -3; i <= 3; i++) {
    const hackle = addToonMesh(
      bodyPivot,
      hackleGeo,
      Math.abs(i) === 3 ? lightBlue : creamChest,
      1.04,
      false,
    );
    const angle = i * 0.30;
    hackle.position.set(
      Math.sin(angle) * 0.125,
      0.165 - Math.abs(i) * 0.018,
      -0.19 - Math.cos(angle) * 0.06,
    );
    hackle.rotation.set(Math.PI + 0.38, 0, -angle * 0.72);
  }

  // 2. Sculpted Layered Wings (shoulder cushion + secondary coverts + 4 3D curved primary plumes)
  const wingPrimaryGeo = createSculptedPlumeGeo(0.46, 0.056, 0.018, 0.14, 0.04);
  const wingCovertGeo = createSculptedPlumeGeo(0.27, 0.052, 0.018, 0.07, 0.02);

  const makeWing = (side: -1 | 1): THREE.Group => {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.205, 0.11, -0.04);
    bodyPivot.add(wingPivot);

    const shoulderGeo = new THREE.SphereGeometry(0.145, 12, 10);
    shoulderGeo.scale(0.36, 0.62, 1.32);
    const shoulder = addToonMesh(wingPivot, shoulderGeo, lightBlue, 1.07);
    shoulder.position.set(side * 0.05, -0.02, 0.11);
    shoulder.rotation.set(0.14, side * 0.16, side * -0.15);

    for (let s = 0; s < 3; s++) {
      const cov = addToonMesh(wingPivot, wingCovertGeo, blueFeather, 1.06);
      cov.position.set(side * (0.068 + s * 0.008), 0.03 - s * 0.042, 0.16 + s * 0.02);
      cov.rotation.set(Math.PI * 0.5 + 0.16 - s * 0.14, side * 0.18, side * 0.18);
    }

    for (let f = 0; f < 4; f++) {
      const mat = f === 0 ? plumeMat : f % 2 === 1 ? blueFeather : lightBlue;
      const prim = addToonMesh(wingPivot, wingPrimaryGeo, mat, 1.07);
      prim.position.set(side * (0.078 + f * 0.006), 0.025 - f * 0.045, 0.22 - f * 0.01);
      prim.rotation.set(Math.PI * 0.5 + 0.22 - f * 0.15, side * 0.24, side * 0.24);
    }
    return wingPivot;
  };

  const wingLPivot = makeWing(-1);
  const wingRPivot = makeWing(1);

  // 3. Long Graceful Slender S-Curved Neck + Cream Throat Stripe inside neckPivot
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.14, -0.17);
  bodyPivot.add(neckPivot);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0.02),
    new THREE.Vector3(0, 0.24, 0.02),
    new THREE.Vector3(0, 0.54, -0.13),
    new THREE.Vector3(0, 0.78, -0.16),
  ]);
  const neckGeo = createTaperedSplineTube(neckCurve, 16, 12, 0.125, 0.070);
  addToonMesh(neckPivot, neckGeo, blueFeather, 1.08);

  const throatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, -0.055),
    new THREE.Vector3(0, 0.24, -0.055),
    new THREE.Vector3(0, 0.53, -0.175),
    new THREE.Vector3(0, 0.74, -0.195),
  ]);
  const throatGeo = createTaperedSplineTube(throatCurve, 14, 10, 0.062, 0.036);
  addToonMesh(neckPivot, throatGeo, creamChest, 1.0, false);

  // 4. Head Pivot atop graceful S-neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, -0.16);
  neckPivot.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.195, 16, 14);
  headGeo.scale(0.86, 0.95, 1.18);
  addToonMesh(headPivot, headGeo, blueFeather, 1.09);

  // Soft Cream Facial Cheek-to-Temple Mask (swept smoothly around lower face)
  const cheekMaskGeo = new THREE.SphereGeometry(0.125, 12, 10);
  cheekMaskGeo.scale(0.54, 0.66, 1.38);
  for (const side of [-1, 1] as const) {
    const cheek = addToonMesh(headPivot, cheekMaskGeo, creamChest, 1.0, false);
    cheek.position.set(side * 0.102, -0.045, -0.085);
    cheek.rotation.set(0.14, side * -0.26, side * 0.18);
  }

  // Swept Cheek Plume Tufts behind jawline
  const cheekPlumeGeo = createSculptedPlumeGeo(0.19, 0.045, 0.016, 0.09, 0.02);
  for (const side of [-1, 1] as const) {
    const ct = addToonMesh(headPivot, cheekPlumeGeo, creamChest, 1.04, false);
    ct.position.set(side * 0.13, -0.055, -0.04);
    ct.rotation.set(Math.PI * 0.5 + 0.12, side * 0.42, side * 0.25);
  }

  // Bright, Cheerful Close-Set Oval Cartoon Eyes + Golden-Amber Iris + Dual Catchlights
  const eyeGeo = new THREE.SphereGeometry(0.084, 14, 12);
  eyeGeo.scale(0.84, 1.28, 0.72);
  const eyeOutlineGeo = new THREE.SphereGeometry(0.090, 12, 10);
  eyeOutlineGeo.scale(0.86, 1.30, 0.68);
  const irisGeo = new THREE.SphereGeometry(0.052, 10, 8);
  irisGeo.scale(0.85, 1.18, 0.58);
  const pupilGeo = new THREE.SphereGeometry(0.036, 10, 8);
  pupilGeo.scale(0.86, 1.16, 0.62);
  const glintBigGeo = new THREE.SphereGeometry(0.017, 6, 6);
  const glintSmallGeo = new THREE.SphereGeometry(0.0085, 6, 6);

  for (const side of [-1, 1] as const) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.078, 0.068, -0.168);
    eyeGroup.rotation.y = side * -0.16;
    headPivot.add(eyeGroup);

    const eyeBg = new THREE.Mesh(eyeOutlineGeo, inkLine);
    eyeBg.position.z = 0.006;
    eyeGroup.add(eyeBg);

    const eye = new THREE.Mesh(eyeGeo, eyeWhite);
    eyeGroup.add(eye);

    const iris = new THREE.Mesh(irisGeo, irisGold);
    iris.position.set(side * -0.004, -0.003, -0.042);
    eyeGroup.add(iris);

    const pup = new THREE.Mesh(pupilGeo, pupilBlack);
    pup.position.set(side * -0.004, -0.003, -0.052);
    eyeGroup.add(pup);

    const g1 = new THREE.Mesh(glintBigGeo, glintWhite);
    g1.position.set(side * -0.004 + 0.015, 0.022, -0.070);
    eyeGroup.add(g1);

    const g2 = new THREE.Mesh(glintSmallGeo, glintWhite);
    g2.position.set(side * -0.004 - 0.014, -0.020, -0.070);
    eyeGroup.add(g2);
  }

  // Cheerful Animated Upper Eyelids (+X rotates backward to open, -X closes forward) + Joyful Brow Arches
  const lidGeo = new THREE.SphereGeometry(0.090, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
  lidGeo.scale(0.86, 1.26, 0.76);
  const browArcGeo = new THREE.TorusGeometry(0.064, 0.010, 6, 12, Math.PI * 0.8);

  const eyelidLPivot = new THREE.Group();
  eyelidLPivot.position.set(-0.078, 0.072, -0.168);
  eyelidLPivot.rotation.set(0.58, 0.16, 0);
  headPivot.add(eyelidLPivot);
  eyelidLPivot.add(new THREE.Mesh(lidGeo, blueFeather));

  const eyelidRPivot = new THREE.Group();
  eyelidRPivot.position.set(0.078, 0.072, -0.168);
  eyelidRPivot.rotation.set(0.58, -0.16, 0);
  headPivot.add(eyelidRPivot);
  eyelidRPivot.add(new THREE.Mesh(lidGeo, blueFeather));

  for (const side of [-1, 1] as const) {
    const brow = new THREE.Mesh(browArcGeo, inkLine);
    brow.position.set(side * 0.082, 0.168, -0.172);
    brow.rotation.set(0.18, side * -0.16, 0.16);
    headPivot.add(brow);
  }

  // Sleek Sculpted Golden Curved Upper Beak + Nostril Slits + Smile Dimples
  const upperBeakShape = new THREE.Shape();
  upperBeakShape.moveTo(0, -0.008);
  upperBeakShape.quadraticCurveTo(0.24, -0.012, 0.46, -0.014);
  upperBeakShape.quadraticCurveTo(0.52, -0.022, 0.50, -0.040);
  upperBeakShape.quadraticCurveTo(0.42, 0.018, 0.16, 0.060);
  upperBeakShape.quadraticCurveTo(0.04, 0.074, 0, 0.062);
  upperBeakShape.closePath();

  const upperBeakGeo = new THREE.ExtrudeGeometry(upperBeakShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.022,
    bevelSegments: 2,
    curveSegments: 12,
  });
  upperBeakGeo.translate(0, 0, -0.036);
  upperBeakGeo.rotateY(Math.PI / 2);
  const upperBeak = addToonMesh(headPivot, upperBeakGeo, orangeBeak, 1.09);
  upperBeak.position.set(0, -0.016, -0.175);

  const nostrilGeo = new THREE.BoxGeometry(0.012, 0.012, 0.042);
  for (const side of [-1, 1] as const) {
    const nostril = new THREE.Mesh(nostrilGeo, clawMat);
    nostril.position.set(side * 0.044, 0.026, -0.265);
    nostril.rotation.y = side * 0.16;
    headPivot.add(nostril);
  }

  // Articulated Lower Mandible + Crimson Mouth + Pink Tongue
  const beakBottomPivot = new THREE.Group();
  beakBottomPivot.position.set(0, -0.030, -0.18);
  headPivot.add(beakBottomPivot);

  const lowerBeakShape = new THREE.Shape();
  lowerBeakShape.moveTo(0, 0.008);
  lowerBeakShape.lineTo(0.42, -0.004);
  lowerBeakShape.quadraticCurveTo(0.25, -0.046, 0, -0.040);
  lowerBeakShape.closePath();

  const lowerBeakGeo = new THREE.ExtrudeGeometry(lowerBeakShape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelSize: 0.014,
    bevelThickness: 0.016,
    bevelSegments: 2,
    curveSegments: 10,
  });
  lowerBeakGeo.translate(0, 0, -0.028);
  lowerBeakGeo.rotateY(Math.PI / 2);
  addToonMesh(beakBottomPivot, lowerBeakGeo, lowerBeakMat, 1.08);

  const mouthInner = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), darkMouth);
  mouthInner.scale.set(0.92, 0.35, 1.9);
  mouthInner.position.set(0, 0.002, -0.11);
  beakBottomPivot.add(mouthInner);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 6), tonguePink);
  tongue.scale.set(0.84, 0.35, 1.7);
  tongue.position.set(0, 0.008, -0.145);
  beakBottomPivot.add(tongue);

  // 5. Lush 7-Plume 3D Sculpted Sweeping Head Crest inside crestPivot
  const crestPivot = new THREE.Group();
  crestPivot.position.set(0, 0.14, 0.01);
  headPivot.add(crestPivot);

  const crestTallGeo = createSculptedPlumeGeo(0.58, 0.056, 0.02, 0.24, 0.06);
  const crestMidGeo = createSculptedPlumeGeo(0.48, 0.050, 0.018, 0.20, 0.04);
  const crestShortGeo = createSculptedPlumeGeo(0.36, 0.042, 0.015, 0.14, 0.03);

  const crestSpecs = [
    { x: -0.046, y: 0.015, z: -0.01, rx: -0.34, ry: 0.24, rz: 0.30, geo: crestShortGeo, mat: lightBlue },
    { x: -0.024, y: 0.026, z: 0.01, rx: -0.48, ry: 0.12, rz: 0.16, geo: crestMidGeo, mat: plumeMat },
    { x: -0.008, y: 0.032, z: 0.025, rx: -0.58, ry: 0.04, rz: 0.05, geo: crestTallGeo, mat: plumeMat },
    { x: 0.012, y: 0.030, z: 0.035, rx: -0.72, ry: -0.04, rz: -0.05, geo: crestTallGeo, mat: plumeMat },
    { x: 0.030, y: 0.020, z: 0.025, rx: -0.84, ry: -0.14, rz: -0.16, geo: crestMidGeo, mat: blueFeather },
    { x: 0.046, y: 0.010, z: 0.0, rx: -0.98, ry: -0.24, rz: -0.28, geo: crestShortGeo, mat: lightBlue },
    { x: 0.0, y: 0.014, z: 0.055, rx: -1.12, ry: 0, rz: 0, geo: crestMidGeo, mat: deepIndigo },
  ];
  for (const sp of crestSpecs) {
    const plume = addToonMesh(crestPivot, sp.geo, sp.mat, 1.08);
    plume.position.set(sp.x, sp.y, sp.z);
    plume.rotation.set(sp.rx, sp.ry, sp.rz);
  }

  // 6. Hero 7-Plume Upright Fanned 3D Tail inside tailPivot (Hero Rear Gameplay Silhouette!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.11, 0.45);
  bodyPivot.add(tailPivot);

  const tailHeroGeo = createSculptedPlumeGeo(1.02, 0.072, 0.022, 0.30, 0.12);
  const tailMidGeo = createSculptedPlumeGeo(0.88, 0.064, 0.02, 0.26, 0.10);
  const tailOuterGeo = createSculptedPlumeGeo(0.72, 0.055, 0.018, 0.20, 0.08);

  for (let i = -3; i <= 3; i++) {
    const absI = Math.abs(i);
    const geo = absI === 0 ? tailHeroGeo : absI <= 1 ? tailMidGeo : tailOuterGeo;
    const mat = absI <= 1 ? plumeMat : absI === 2 ? blueFeather : lightBlue;
    const plume = addToonMesh(tailPivot, geo, mat, 1.07);
    plume.position.set(i * 0.042, -absI * 0.018, 0.04);
    plume.rotation.set(0.68 + absI * 0.08, i * 0.14, -i * 0.18);
  }

  // Fluffy cream under-tail covert tuft
  const underTailGeo = new THREE.ConeGeometry(0.095, 0.24, 8);
  underTailGeo.rotateX(Math.PI / 2 + 0.35);
  const underTail = addToonMesh(tailPivot, underTailGeo, creamChest, 1.04, false);
  underTail.position.set(0, -0.05, 0.13);

  // 7. Feathered Drumstick Thighs, Cream Feather Cuffs, Scaled Legs & 3-Toed Splayed Feet
  const makeLeg = (xOffset: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.80, 0.03);
    root.add(legPivot);

    const thighPuffGeo = new THREE.SphereGeometry(0.105, 10, 10);
    thighPuffGeo.scale(0.86, 1.24, 0.96);
    const thighPuff = addToonMesh(legPivot, thighPuffGeo, blueFeather, 1.08);
    thighPuff.position.set(0, -0.09, 0);

    const cuffGeo = new THREE.TorusGeometry(0.062, 0.024, 6, 10);
    cuffGeo.rotateX(Math.PI / 2);
    const cuff = addToonMesh(legPivot, cuffGeo, creamChest, 1.04, false);
    cuff.position.set(0, -0.19, 0.01);

    const thighGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.32, 8);
    const legMesh = addToonMesh(legPivot, thighGeo, legAmber, 1.09);
    legMesh.position.set(0, -0.28, 0.02);
    legMesh.rotation.x = -0.14;

    const kneeGeo = new THREE.SphereGeometry(0.046, 8, 8);
    const knee = addToonMesh(legPivot, kneeGeo, legAmber, 1.08);
    knee.position.set(0, -0.44, 0.05);

    const shinGeo = new THREE.CylinderGeometry(0.036, 0.030, 0.32, 8);
    const shin = addToonMesh(legPivot, shinGeo, legAmber, 1.09);
    shin.position.set(0, -0.59, 0.01);
    shin.rotation.x = 0.22;

    // Subtle dark-amber horizontal scale rings on tarsus
    const scaleBandGeo = new THREE.TorusGeometry(0.034, 0.006, 5, 10);
    scaleBandGeo.rotateX(Math.PI / 2);
    for (const sy of [-0.54, -0.62]) {
      const band = new THREE.Mesh(scaleBandGeo, clawMat);
      band.position.set(0, sy, sy === -0.54 ? 0.022 : 0.005);
      legPivot.add(band);
    }

    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.74, -0.03);
    legPivot.add(footGroup);

    const toeGeo = new THREE.CapsuleGeometry(0.024, 0.16, 4, 6);
    toeGeo.rotateX(Math.PI / 2);
    const clawGeo = new THREE.ConeGeometry(0.020, 0.072, 6);
    clawGeo.rotateX(-Math.PI / 2);

    for (const yaw of [-0.42, 0, 0.42]) {
      const toePivot = new THREE.Group();
      toePivot.rotation.y = yaw;
      footGroup.add(toePivot);

      const toe = addToonMesh(toePivot, toeGeo, legAmber, 1.08);
      toe.position.set(0, 0, -0.10);

      const claw = addToonMesh(toePivot, clawGeo, clawMat, 1.06);
      claw.position.set(0, -0.004, -0.21);
    }

    const rearToeGeo = new THREE.CapsuleGeometry(0.020, 0.068, 4, 6);
    rearToeGeo.rotateX(Math.PI / 2);
    const rearToe = addToonMesh(footGroup, rearToeGeo, legAmber, 1.08);
    rearToe.position.set(0, 0.01, 0.065);

    return legPivot;
  };

  const leftLegPivot = makeLeg(-0.145);
  const rightLegPivot = makeLeg(0.145);

  // 8. Cartoon Figure-8 Whirlwind Motion-Blur Vortex around feet
  const whirlwindGroup = new THREE.Group();
  whirlwindGroup.position.set(0, 0.36, 0.03);
  root.add(whirlwindGroup);

  const blurGeo = new THREE.TorusGeometry(0.40, 0.07, 8, 24);
  blurGeo.rotateY(Math.PI / 2);
  const blurMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.74,
  });
  const speedBlurDisc = new THREE.Mesh(blurGeo, blurMat);
  whirlwindGroup.add(speedBlurDisc);

  const swirlGeo = new THREE.TorusGeometry(0.44, 0.054, 8, 22, Math.PI * 1.45);
  swirlGeo.rotateY(Math.PI / 2);
  const swirlMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.84,
  });
  const swirl1 = new THREE.Mesh(swirlGeo, swirlMat);
  swirl1.position.x = -0.14;
  whirlwindGroup.add(swirl1);

  const swirl2 = new THREE.Mesh(swirlGeo, swirlMat);
  swirl2.position.x = 0.14;
  swirl2.rotation.x = Math.PI;
  whirlwindGroup.add(swirl2);

  const streakMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.75,
  });
  const streakArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.042, 6, 18, Math.PI * 1.2),
    streakMat,
  );
  streakArc.rotation.y = Math.PI / 2;
  streakArc.rotation.x = Math.PI * 0.5;
  whirlwindGroup.add(streakArc);

  const whiteArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.026, 6, 18, Math.PI * 0.85),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }),
  );
  whiteArc.rotation.y = Math.PI / 2;
  whiteArc.rotation.x = Math.PI * 1.2;
  whirlwindGroup.add(whiteArc);

  const swirlDustRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.075, 8, 20),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.45,
    }),
  );
  swirlDustRing.rotation.x = Math.PI / 2;
  swirlDustRing.position.y = -0.24;
  whirlwindGroup.add(swirlDustRing);

  return {
    root,
    bodyPivot,
    neckPivot,
    headPivot,
    crestPivot,
    tailPivot,
    leftLegPivot,
    rightLegPivot,
    beakBottomPivot,
    wingLPivot,
    wingRPivot,
    eyelidLPivot,
    eyelidRPivot,
    speedBlurDisc,
    whirlwindGroup,
  };
}

/**
 * Builds an AAA stylized desert Coyote (El Coyote) with procedural russet fur coat,
 * scruffy hunched S-neck, sculpted cheek tufts & crown hair, tall curved sculpted ears,
 * scheming/shocked golden-amber eyes with catchlights, hinged snout jaw with fangs & tongue,
 * articulated arms with 4-fingered paws, sculpted haunches with 3-toed feet,
 * curved bushy dark-tipped tail, and brass-harnessed ACME Rocket Pack with thruster bell.
 */
export function createCoyoteModel(
  gradientMap: THREE.DataTexture,
  furTex?: THREE.CanvasTexture,
  tailTex?: THREE.CanvasTexture,
  acmePackTex?: THREE.CanvasTexture,
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.88;
  root.add(bodyPivot);

  const furBrown = new THREE.MeshToonMaterial({
    map: furTex ?? null,
    color: 0xffffff,
    gradientMap,
  });
  if (!furTex) furBrown.color.setHex(0xa4572c);

  const darkFur = new THREE.MeshToonMaterial({ color: 0x5c2b14, gradientMap });
  const creamBelly = new THREE.MeshToonMaterial({ color: 0xf6deb6, gradientMap });
  const tailMat = new THREE.MeshToonMaterial({
    map: tailTex ?? null,
    color: tailTex ? 0xffffff : 0xa4572c,
    gradientMap,
  });
  const earPink = new THREE.MeshToonMaterial({ color: 0xf9a8d4, gradientMap });
  const acmePackMat = new THREE.MeshToonMaterial({
    map: acmePackTex ?? null,
    color: acmePackTex ? 0xffffff : 0xdc2626,
    gradientMap,
  });
  const acmeRed = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap });
  const silverMetal = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    metalness: 0.72,
    roughness: 0.25,
  });
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    metalness: 0.76,
    roughness: 0.34,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.78,
    roughness: 0.24,
  });
  const eyeYellow = new THREE.MeshToonMaterial({ color: 0xfef08a, gradientMap });
  const irisAmber = new THREE.MeshBasicMaterial({ color: 0xb45309 });
  const pupilBlack = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const glintWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const toothWhite = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const darkMouth = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
  const tonguePink = new THREE.MeshToonMaterial({ color: 0xfb7185, gradientMap });
  const inkLine = new THREE.MeshBasicMaterial({ color: 0x1a0f0a });

  // 1. Lean, scrappy pear-shaped Coyote Torso + Dorsal Spine Tufts
  const torsoPts = [
    new THREE.Vector2(0.01, -0.45),
    new THREE.Vector2(0.24, -0.37),
    new THREE.Vector2(0.32, -0.18),
    new THREE.Vector2(0.28, 0.08),
    new THREE.Vector2(0.215, 0.32),
    new THREE.Vector2(0.165, 0.48),
    new THREE.Vector2(0.01, 0.54),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  torsoGeo.scale(0.92, 1.0, 0.86);
  const torso = addToonMesh(bodyPivot, torsoGeo, furBrown, 1.07);
  torso.position.set(0, 0.14, 0);
  torso.rotation.x = 0.18;

  // Tapered Cream Chest-to-Belly Patch + Collarbone Scruff Tufts
  const bellyGeo = new THREE.SphereGeometry(0.245, 14, 12);
  bellyGeo.scale(0.76, 1.42, 0.56);
  const belly = addToonMesh(bodyPivot, bellyGeo, creamBelly, 1.0, false);
  belly.position.set(0, 0.12, -0.17);
  belly.rotation.x = 0.18;

  const scruffGeo = new THREE.ConeGeometry(0.045, 0.15, 6);
  for (let i = -2; i <= 2; i++) {
    const tuft = addToonMesh(bodyPivot, scruffGeo, creamBelly, 1.04, false);
    const ang = i * 0.28;
    tuft.position.set(Math.sin(ang) * 0.11, 0.44 - Math.abs(i) * 0.02, -0.15 - Math.cos(ang) * 0.04);
    tuft.rotation.set(Math.PI + 0.34, 0, -ang * 0.65);
  }

  // 2. Slender Hunched Scruffy Neck inside neckPivot
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.54, -0.05);
  bodyPivot.add(neckPivot);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0.02),
    new THREE.Vector3(0, 0.10, -0.02),
    new THREE.Vector3(0, 0.23, -0.08),
  ]);
  const neckGeo = createTaperedSplineTube(neckCurve, 10, 10, 0.135, 0.105);
  addToonMesh(neckPivot, neckGeo, furBrown, 1.08);

  const throatPatchGeo = createTaperedSplineTube(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, -0.06),
      new THREE.Vector3(0, 0.11, -0.085),
      new THREE.Vector3(0, 0.21, -0.13),
    ]),
    8,
    8,
    0.072,
    0.055,
  );
  addToonMesh(neckPivot, throatPatchGeo, creamBelly, 1.0, false);

  // Back-of-neck scruff tufts (adds silhouette detail from behind)
  const napeTuftGeo = createSculptedPlumeGeo(0.16, 0.045, 0.018, 0.09, 0.02);
  for (let i = -1; i <= 1; i++) {
    const nt = addToonMesh(neckPivot, napeTuftGeo, darkFur, 1.05, false);
    nt.position.set(i * 0.045, 0.08, 0.08);
    nt.rotation.set(1.25, i * 0.22, 0);
  }

  // 3. Articulated Lanky Arms with Elbow Fur Tufts & 4-Fingered Expressive Paws
  const fingerGeo = new THREE.CapsuleGeometry(0.020, 0.075, 4, 6);
  fingerGeo.rotateX(Math.PI / 2);

  const makeArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.28, 0.49, -0.02);
    bodyPivot.add(armPivot);

    const shoulderGeo = new THREE.SphereGeometry(0.085, 8, 8);
    addToonMesh(armPivot, shoulderGeo, furBrown, 1.07);

    const upperGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.34, 8);
    const upper = addToonMesh(armPivot, upperGeo, furBrown, 1.08);
    upper.position.set(side * 0.045, -0.16, 0.01);
    upper.rotation.z = side * -0.18;

    const elbowTuft = addToonMesh(armPivot, scruffGeo, furBrown, 1.05, false);
    elbowTuft.position.set(side * 0.07, -0.32, 0.07);
    elbowTuft.rotation.set(1.15, 0, side * -0.2);

    const foreGeo = new THREE.CylinderGeometry(0.058, 0.048, 0.33, 8);
    const fore = addToonMesh(armPivot, foreGeo, furBrown, 1.08);
    fore.position.set(side * 0.075, -0.38, -0.12);
    fore.rotation.x = 0.78;

    const pawGroup = new THREE.Group();
    pawGroup.position.set(side * 0.075, -0.49, -0.26);
    armPivot.add(pawGroup);

    const palmGeo = new THREE.SphereGeometry(0.074, 8, 8);
    palmGeo.scale(0.95, 0.65, 1.15);
    addToonMesh(pawGroup, palmGeo, creamBelly, 1.08);

    // 3 splayed fingers + inner thumb
    for (const yaw of [-0.36, 0, 0.36]) {
      const fp = new THREE.Group();
      fp.rotation.y = yaw;
      pawGroup.add(fp);
      const f = addToonMesh(fp, fingerGeo, creamBelly, 1.08);
      f.position.set(0, -0.005, -0.075);
    }
    const thumb = addToonMesh(pawGroup, fingerGeo, creamBelly, 1.08);
    thumb.position.set(side * -0.055, -0.005, -0.035);
    thumb.rotation.y = side * -0.75;

    return armPivot;
  };

  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);

  // 4. Expressive Head Pivot atop hunched S-neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.25, -0.09);
  neckPivot.add(headPivot);

  const craniumGeo = new THREE.SphereGeometry(0.245, 16, 14);
  craniumGeo.scale(0.92, 0.96, 1.12);
  addToonMesh(headPivot, craniumGeo, furBrown, 1.08);

  // Swept scruffy crown fur tuft between ears
  const crownPlumeGeo = createSculptedPlumeGeo(0.16, 0.032, 0.014, 0.14, 0.02);
  for (let i = -1; i <= 1; i++) {
    const cp = addToonMesh(headPivot, crownPlumeGeo, i === 0 ? darkFur : furBrown, 1.07);
    cp.position.set(i * 0.024, 0.21, 0.04);
    cp.rotation.set(-0.92 - Math.abs(i) * 0.12, i * 0.15, -i * 0.22);
  }

  // Signature 4-Layer Sculpted Cheek-Fur Fluff on both cheeks
  const cheekTuftGeo = createSculptedPlumeGeo(0.23, 0.056, 0.02, 0.11, 0.03);
  for (const side of [-1, 1] as const) {
    for (let t = 0; t < 3; t++) {
      const tuft = addToonMesh(headPivot, cheekTuftGeo, t === 1 ? furBrown : creamBelly, 1.07);
      tuft.position.set(side * 0.20, -0.05 + (t - 1) * 0.055, -0.03);
      tuft.rotation.set(Math.PI * 0.5 + (t - 1) * 0.18, side * 0.55, side * (-0.35 + t * 0.12));
    }
  }

  // Sculpted Upper Muzzle + Nose Bridge + Cheek Pads + Bulbous Black Nose
  const muzzleBaseGeo = new THREE.SphereGeometry(0.145, 12, 10);
  muzzleBaseGeo.scale(0.88, 0.72, 1.65);
  const muzzleBase = addToonMesh(headPivot, muzzleBaseGeo, creamBelly, 1.07);
  muzzleBase.position.set(0, -0.05, -0.29);

  // Russet fur nose-bridge extending gracefully from forehead down top of snout
  const bridgeGeo = new THREE.CapsuleGeometry(0.055, 0.24, 4, 8);
  bridgeGeo.rotateX(Math.PI / 2 - 0.18);
  const bridge = addToonMesh(headPivot, bridgeGeo, furBrown, 1.05, false);
  bridge.position.set(0, 0.015, -0.29);

  // Puffy whisker cheek pads at tip of snout
  const padGeo = new THREE.SphereGeometry(0.072, 10, 8);
  padGeo.scale(0.9, 0.75, 1.15);
  for (const side of [-1, 1] as const) {
    const pad = addToonMesh(headPivot, padGeo, creamBelly, 1.06);
    pad.position.set(side * 0.055, -0.07, -0.45);
  }

  const snoutTipGeo = new THREE.ConeGeometry(0.088, 0.24, 10);
  snoutTipGeo.rotateX(-Math.PI / 2);
  const snoutTip = addToonMesh(headPivot, snoutTipGeo, creamBelly, 1.07);
  snoutTip.position.set(0, -0.045, -0.49);

  // Shiny Black Bulbous Coyote Nose + specular highlight dot
  const noseGeo = new THREE.SphereGeometry(0.068, 12, 10);
  noseGeo.scale(1.08, 0.88, 1.16);
  const nose = addToonMesh(headPivot, noseGeo, pupilBlack, 1.0, false);
  nose.position.set(0, -0.025, -0.60);
  const noseGlint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintWhite);
  noseGlint.position.set(0.022, 0.018, -0.052);
  nose.add(noseGlint);

  // Upper canine fangs peeking cleanly from upper lip
  const fangGeo = new THREE.ConeGeometry(0.020, 0.065, 6);
  fangGeo.rotateX(Math.PI);
  for (const side of [-1, 1] as const) {
    const fang = new THREE.Mesh(fangGeo, toothWhite);
    fang.position.set(side * 0.062, -0.105, -0.39);
    headPivot.add(fang);
  }

  // Articulated Hinged Lower Jaw (`jawPivot`) with Crimson Mouth & Pink Tongue
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.095, -0.16);
  headPivot.add(jawPivot);

  const lowerJawGeo = new THREE.CapsuleGeometry(0.058, 0.26, 4, 8);
  lowerJawGeo.rotateX(Math.PI / 2);
  lowerJawGeo.scale(1.18, 0.62, 1.0);
  const lowerJaw = addToonMesh(jawPivot, lowerJawGeo, creamBelly, 1.07);
  lowerJaw.position.set(0, -0.015, -0.18);

  const mouthCav = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), darkMouth);
  mouthCav.scale.set(0.95, 0.35, 2.2);
  mouthCav.position.set(0, 0.008, -0.16);
  jawPivot.add(mouthCav);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), tonguePink);
  tongue.scale.set(0.86, 0.36, 1.9);
  tongue.position.set(0, 0.014, -0.20);
  jawPivot.add(tongue);

  // Tall Curved Sculpted Desert Coyote Ears inside earLPivot & earRPivot
  const earOuterGeo = createSculptedPlumeGeo(0.58, 0.125, 0.036, 0.08, 0.04);
  const earInnerGeo = createSculptedPlumeGeo(0.42, 0.075, 0.016, 0.05, 0.02);
  const earTipGeo = new THREE.ConeGeometry(0.034, 0.11, 6);

  const makeEar = (side: -1 | 1): THREE.Group => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.135, 0.175, 0.02);
    earPivot.rotation.set(-0.04, side * -0.22, side * -0.36);
    headPivot.add(earPivot);

    addToonMesh(earPivot, earOuterGeo, furBrown, 1.08);
    const inner = new THREE.Mesh(earInnerGeo, earPink);
    inner.position.set(0, 0.06, -0.028);
    earPivot.add(inner);

    const earTuft = addToonMesh(earPivot, scruffGeo, creamBelly, 1.04, false);
    earTuft.position.set(side * -0.02, 0.05, -0.035);
    earTuft.rotation.set(0.25, 0, side * 0.35);

    const earTip = new THREE.Mesh(earTipGeo, darkFur);
    earTip.position.set(0, 0.56, 0.075);
    earTip.rotation.x = 0.22;
    earPivot.add(earTip);

    return earPivot;
  };

  const earLPivot = makeEar(-1);
  const earRPivot = makeEar(1);

  // Expressive Close-Set Scheming / Shocked Oval Eyes + Golden Sclera + Iris + Dual Catchlights
  const eyeGeo = new THREE.SphereGeometry(0.086, 14, 12);
  eyeGeo.scale(0.84, 1.24, 0.72);
  const eyeOutlineGeo = new THREE.SphereGeometry(0.093, 12, 10);
  eyeOutlineGeo.scale(0.86, 1.26, 0.68);
  const irisGeo = new THREE.SphereGeometry(0.048, 10, 8);
  irisGeo.scale(0.85, 1.15, 0.58);
  const pupGeo = new THREE.SphereGeometry(0.032, 10, 8);
  pupGeo.scale(0.85, 1.12, 0.62);
  const glintBigGeo = new THREE.SphereGeometry(0.015, 6, 6);
  const glintSmallGeo = new THREE.SphereGeometry(0.008, 6, 6);

  const eyeMeshes: THREE.Mesh[] = [];
  const pupilMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.095, 0.088, -0.195);
    eyeGroup.rotation.y = side * -0.14;
    headPivot.add(eyeGroup);

    const eyeBg = new THREE.Mesh(eyeOutlineGeo, inkLine);
    eyeBg.position.z = 0.006;
    eyeGroup.add(eyeBg);

    const eye = new THREE.Mesh(eyeGeo, eyeYellow);
    eyeGroup.add(eye);
    eyeMeshes.push(eye);

    const iris = new THREE.Mesh(irisGeo, irisAmber);
    iris.position.set(side * -0.004, -0.002, -0.042);
    eyeGroup.add(iris);

    const pup = new THREE.Mesh(pupGeo, pupilBlack);
    pup.position.set(side * -0.004, -0.002, -0.050);
    eyeGroup.add(pup);
    pupilMeshes.push(pup);

    const g1 = new THREE.Mesh(glintBigGeo, glintWhite);
    g1.position.set(side * -0.004 + 0.014, 0.020, -0.068);
    eyeGroup.add(g1);

    const g2 = new THREE.Mesh(glintSmallGeo, glintWhite);
    g2.position.set(side * -0.004 - 0.012, -0.018, -0.068);
    eyeGroup.add(g2);
  }

  // Heavy Half-Lidded Scheming Eyelids + Furrowed Brow Ridges
  // (+X rotation lifts lid back to reveal wide shocked eye; -X drops lid forward over eye!)
  const browLidGeo = new THREE.SphereGeometry(0.093, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46);
  browLidGeo.scale(0.86, 1.24, 0.76);
  const browBarGeo = new THREE.CapsuleGeometry(0.016, 0.078, 4, 6);
  browBarGeo.rotateZ(Math.PI / 2);

  const eyelidLPivot = new THREE.Group();
  eyelidLPivot.position.set(-0.095, 0.092, -0.195);
  eyelidLPivot.rotation.set(-0.12, 0.14, -0.22);
  headPivot.add(eyelidLPivot);
  eyelidLPivot.add(new THREE.Mesh(browLidGeo, furBrown));
  const browBarL = new THREE.Mesh(browBarGeo, inkLine);
  browBarL.position.set(0, 0.064, -0.046);
  eyelidLPivot.add(browBarL);

  const eyelidRPivot = new THREE.Group();
  eyelidRPivot.position.set(0.095, 0.092, -0.195);
  eyelidRPivot.rotation.set(-0.12, -0.14, 0.22);
  headPivot.add(eyelidRPivot);
  eyelidRPivot.add(new THREE.Mesh(browLidGeo, furBrown));
  const browBarR = new THREE.Mesh(browBarGeo, inkLine);
  browBarR.position.set(0, 0.064, -0.046);
  eyelidRPivot.add(browBarR);

  // 5. Deluxe Brass-Strapped ACME Rocket Pack (Hero Rear View!)
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.26, 0.30);
  packGroup.rotation.x = 0.20;
  bodyPivot.add(packGroup);

  const packGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.56, 14);
  const pack = addToonMesh(packGroup, packGeo, acmePackMat, 1.07);
  // Rotate so "ACME" label at UV 0.25/0.75 faces +Z directly toward player camera
  pack.rotation.y = Math.PI / 2;

  // Ogive brushed-steel rocket nosecone + red fuse tip
  const packNosePts = [
    new THREE.Vector2(0.15, 0),
    new THREE.Vector2(0.135, 0.09),
    new THREE.Vector2(0.09, 0.19),
    new THREE.Vector2(0.01, 0.27),
  ];
  const cap = addToonMesh(packGroup, new THREE.LatheGeometry(packNosePts, 14), silverMetal, 1.07);
  cap.position.y = 0.28;

  const capTip = addToonMesh(packGroup, new THREE.SphereGeometry(0.036, 8, 8), acmeRed, 1.08, false);
  capTip.position.y = 0.55;

  // Double brass clamping rings
  const strapGeo = new THREE.TorusGeometry(0.155, 0.022, 6, 16);
  strapGeo.rotateX(Math.PI / 2);
  for (const sy of [-0.17, 0.17]) {
    const strap = addToonMesh(packGroup, strapGeo, brassMat, 1.05, false);
    strap.position.y = sy;
  }

  // Snug brass waist belt + diagonal shoulder harness straps + chest buckle
  const chestStrapGeo = new THREE.TorusGeometry(0.232, 0.018, 6, 18);
  chestStrapGeo.rotateX(Math.PI / 2);
  chestStrapGeo.scale(1.0, 0.84, 1.0);
  const chestStrap = addToonMesh(bodyPivot, chestStrapGeo, brassMat, 1.04, false);
  chestStrap.position.set(0, 0.20, 0.0);
  chestStrap.rotation.x = 0.18;

  const shoulderStrapGeo = new THREE.TorusGeometry(0.215, 0.016, 6, 16);
  shoulderStrapGeo.rotateY(Math.PI / 2);
  shoulderStrapGeo.scale(1.0, 1.18, 0.88);
  for (const side of [-1, 1] as const) {
    const shStrap = addToonMesh(bodyPivot, shoulderStrapGeo, brassMat, 1.04, false);
    shStrap.position.set(side * 0.115, 0.34, 0.02);
    shStrap.rotation.set(0.18, side * -0.22, side * 0.16);
  }

  const buckle = addToonMesh(bodyPivot, new THREE.BoxGeometry(0.085, 0.075, 0.036), brassMat, 1.06, false);
  buckle.position.set(0, 0.19, -0.195);

  // Side pressure gauge with white dial & red needle
  const gauge = addToonMesh(
    packGroup,
    new THREE.CylinderGeometry(0.068, 0.068, 0.04, 12),
    brassMat,
    1.07,
    false,
  );
  gauge.rotation.z = Math.PI / 2;
  gauge.position.set(0.155, 0.12, 0.02);

  const dialFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.045, 12),
    glintWhite,
  );
  dialFace.rotation.z = Math.PI / 2;
  dialFace.position.set(0.16, 0.12, 0.02);
  packGroup.add(dialFace);

  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.01), acmeRed);
  needle.position.set(0.184, 0.132, 0.02);
  needle.rotation.x = 0.55;
  packGroup.add(needle);

  // Flared gunmetal exhaust nozzle bell at bottom of rocket pack
  const bellPts = [
    new THREE.Vector2(0.13, 0),
    new THREE.Vector2(0.085, -0.07),
    new THREE.Vector2(0.135, -0.17),
    new THREE.Vector2(0.11, -0.17),
  ];
  const nozzle = addToonMesh(packGroup, new THREE.LatheGeometry(bellPts, 14), gunmetal, 1.07);
  nozzle.position.y = -0.27;

  // 3-Layer High-Energy Rocket Jet Exhaust Flame
  const flameGeo = new THREE.ConeGeometry(0.14, 0.56, 10);
  flameGeo.rotateX(Math.PI);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0,
  });
  const extraJetFlame = new THREE.Mesh(flameGeo, flameMat);
  extraJetFlame.position.set(0, -0.58, 0);
  extraJetFlame.visible = false;
  packGroup.add(extraJetFlame);

  const midFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.40, 8),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  midFlame.rotation.x = Math.PI;
  midFlame.position.y = 0.08;
  extraJetFlame.add(midFlame);

  const coreFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.24, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  coreFlame.rotation.x = Math.PI;
  coreFlame.position.y = 0.14;
  extraJetFlame.add(coreFlame);

  // 6. Curved Bushy Dark-Tipped Coyote Tail inside tailPivot
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.16, 0.24);
  bodyPivot.add(tailPivot);

  const coyoteTailGeo = createSculptedPlumeGeo(0.95, 0.175, 0.145, 0.30, 0.14);
  const tailMesh = addToonMesh(tailPivot, coyoteTailGeo, tailMat, 1.07);
  tailMesh.rotation.x = 1.08;

  // Fluffy base fur collar around tail root
  for (let i = -1; i <= 1; i++) {
    const rt = addToonMesh(tailPivot, scruffGeo, furBrown, 1.05, false);
    rt.position.set(i * 0.06, 0.04, 0.06);
    rt.rotation.set(1.2, i * 0.3, 0);
  }

  // 7. Sculpted Furry Haunches, Ankle Cuffs & Long 3-Toed Digitigrade Coyote Feet
  const footToeGeo = new THREE.CapsuleGeometry(0.032, 0.14, 4, 6);
  footToeGeo.rotateX(Math.PI / 2);
  const footClawGeo = new THREE.ConeGeometry(0.022, 0.065, 6);
  footClawGeo.rotateX(-Math.PI / 2);

  const makeLeg = (xOffset: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.72, 0.02);
    root.add(legPivot);

    // Sculpted furry haunch/thigh
    const haunchGeo = new THREE.SphereGeometry(0.115, 10, 10);
    haunchGeo.scale(0.84, 1.32, 0.96);
    const haunch = addToonMesh(legPivot, haunchGeo, furBrown, 1.08);
    haunch.position.set(0, -0.11, 0.01);

    // Upper thigh & angled knee
    const thighGeo = new THREE.CylinderGeometry(0.074, 0.056, 0.28, 8);
    const thigh = addToonMesh(legPivot, thighGeo, furBrown, 1.08);
    thigh.position.set(0, -0.26, 0.02);
    thigh.rotation.x = -0.14;

    const knee = addToonMesh(legPivot, new THREE.SphereGeometry(0.056, 8, 8), furBrown, 1.08);
    knee.position.set(0, -0.40, 0.04);

    // Lower shin & cream fur ankle cuff
    const shinGeo = new THREE.CylinderGeometry(0.054, 0.046, 0.28, 8);
    const shin = addToonMesh(legPivot, shinGeo, furBrown, 1.08);
    shin.position.set(0, -0.53, 0.01);
    shin.rotation.x = 0.18;

    const ankleCuff = addToonMesh(
      legPivot,
      new THREE.TorusGeometry(0.055, 0.022, 6, 10),
      creamBelly,
      1.04,
      false,
    );
    ankleCuff.rotation.x = Math.PI / 2;
    ankleCuff.position.set(0, -0.64, -0.02);

    // Sculpted 3-Toed Cartoon Coyote Foot (zero rectangular boxes!)
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.68, -0.03);
    legPivot.add(footGroup);

    const heelGeo = new THREE.SphereGeometry(0.072, 10, 8);
    heelGeo.scale(1.05, 0.65, 1.45);
    const heel = addToonMesh(footGroup, heelGeo, creamBelly, 1.08);
    heel.position.set(0, 0, -0.03);

    for (const yaw of [-0.30, 0, 0.30]) {
      const tp = new THREE.Group();
      tp.rotation.y = yaw;
      footGroup.add(tp);

      const toe = addToonMesh(tp, footToeGeo, creamBelly, 1.08);
      toe.position.set(0, -0.005, -0.13);

      const claw = addToonMesh(tp, footClawGeo, darkFur, 1.05);
      claw.position.set(0, -0.012, -0.24);
    }

    return legPivot;
  };

  const leftLegPivot = makeLeg(-0.175);
  const rightLegPivot = makeLeg(0.175);

  let isShockedState = false;
  const setCharred = (charred: boolean) => {
    furBrown.color.setHex(charred ? 0x2c2422 : furTex ? 0xffffff : 0xa4572c);
    tailMat.color.setHex(charred ? 0x2c2422 : tailTex ? 0xffffff : 0xa4572c);
    creamBelly.color.setHex(charred ? 0x423835 : 0xf6deb6);
    earPink.color.setHex(charred ? 0x524542 : 0xf9a8d4);
  };

  const setShocked = (shocked: boolean) => {
    isShockedState = shocked;
    if (shocked) {
      eyelidLPivot.rotation.set(0.65, 0.14, 0);
      eyelidRPivot.rotation.set(0.65, -0.14, 0);
      earLPivot.rotation.set(0.12, -0.18, -0.45);
      earRPivot.rotation.set(0.12, 0.18, 0.45);
      jawPivot.rotation.x = 0.55;
      pupilMeshes.forEach((p) => p.scale.setScalar(0.55));
      eyeMeshes.forEach((e) => e.scale.setScalar(1.22));
    } else {
      eyelidLPivot.rotation.set(-0.12, 0.14, -0.22);
      eyelidRPivot.rotation.set(-0.12, -0.14, 0.22);
      earLPivot.rotation.set(-0.04, -0.22, -0.36);
      earRPivot.rotation.set(-0.04, 0.22, 0.36);
      jawPivot.rotation.x = 0;
      pupilMeshes.forEach((p) => p.scale.setScalar(1));
      eyeMeshes.forEach((e) => e.scale.setScalar(1));
    }
  };

  // Expose shocked state subtly on userData so animateCharacterRig avoids overriding shocked eyes
  root.userData.isCoyoteShocked = () => isShockedState;

  return {
    root,
    bodyPivot,
    neckPivot,
    headPivot,
    tailPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    earLPivot,
    earRPivot,
    jawPivot,
    eyelidLPivot,
    eyelidRPivot,
    extraJetFlame,
    setCharred,
    setShocked,
  };
}

/**
 * Creates a sculpted AAA cast-iron ACME Anvil with beveled ExtrudeGeometry profile,
 * forged iron texture, brass nameplate with rivets, hardy hole, tapered horn, and shockwave ring.
 */
export function createAnvilObstacle(
  gradientMap: THREE.DataTexture,
  acmeTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
  warningTex: THREE.CanvasTexture,
  shockwaveTex: THREE.CanvasTexture,
  ironMap: THREE.CanvasTexture,
  ironBump: THREE.CanvasTexture,
): {
  root: THREE.Group;
  anvilBody: THREE.Group;
  shadowDisc: THREE.Mesh;
  warningRing: THREE.Mesh;
  shockwaveRing: THREE.Mesh;
} {
  const root = new THREE.Group();
  const anvilBody = new THREE.Group();
  root.add(anvilBody);

  const ironMat = new THREE.MeshStandardMaterial({
    map: ironMap,
    bumpMap: ironBump,
    bumpScale: 0.045,
    color: 0xffffff,
    metalness: 0.68,
    roughness: 0.34,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1f242d,
    metalness: 0.72,
    roughness: 0.28,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.8,
    roughness: 0.22,
  });
  const plateMat = new THREE.MeshToonMaterial({ map: acmeTex, color: 0xffffff, gradientMap });

  // Sculpted beveled blacksmith anvil silhouette along XY, extruded along Z
  const shape = new THREE.Shape();
  shape.moveTo(-0.78, 0.04);
  shape.lineTo(0.78, 0.04);
  shape.lineTo(0.72, 0.26);
  shape.lineTo(0.46, 0.32);
  shape.quadraticCurveTo(0.34, 0.56, 0.44, 0.78);
  shape.lineTo(0.76, 0.84);
  shape.lineTo(0.76, 1.24);
  shape.lineTo(-0.78, 1.24);
  shape.lineTo(-0.78, 0.88);
  shape.lineTo(-0.46, 0.78);
  shape.quadraticCurveTo(-0.36, 0.56, -0.46, 0.32);
  shape.lineTo(-0.72, 0.26);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.36);
  addToonMesh(anvilBody, bodyGeo, ironMat, 1.045);

  // Heavy lower corner mounting feet + hex anchor bolts
  const footGeo = new THREE.BoxGeometry(0.32, 0.14, 0.96);
  for (const fx of [-0.56, 0.56]) {
    const foot = addToonMesh(anvilBody, footGeo, darkIronMat, 1.05);
    foot.position.set(fx, 0.08, 0);
  }
  const boltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.08, 6);
  for (const fx of [-0.6, 0.6]) {
    for (const fz of [-0.38, 0.38]) {
      const bolt = addToonMesh(anvilBody, boltGeo, brassMat, 1.08, false);
      bolt.position.set(fx, 0.18, fz);
    }
  }

  // Sweeping forged conical horn extending right (+X)
  const hornPts = [
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.22, 0.18),
    new THREE.Vector2(0.15, 0.48),
    new THREE.Vector2(0.055, 0.78),
    new THREE.Vector2(0.01, 0.84),
  ];
  const hornGeo = new THREE.LatheGeometry(hornPts, 14);
  hornGeo.rotateZ(-Math.PI / 2);
  const horn = addToonMesh(anvilBody, hornGeo, ironMat, 1.055);
  horn.position.set(0.75, 1.06, 0);

  // Recessed square hardy hole & round pritchel hole on top face
  const hardy = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), darkIronMat);
  hardy.position.set(-0.46, 1.3, 0);
  anvilBody.add(hardy);
  const pritchel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10),
    darkIronMat,
  );
  pritchel.position.set(-0.22, 1.3, 0.12);
  anvilBody.add(pritchel);

  // Riveted brass-framed ACME nameplates on front & back
  const frameGeo = new THREE.BoxGeometry(0.96, 0.44, 0.06);
  const badgeGeo = new THREE.PlaneGeometry(0.86, 0.36);
  const rivetGeo = new THREE.SphereGeometry(0.025, 6, 6);
  for (const zSide of [-1, 1] as const) {
    const frame = addToonMesh(anvilBody, frameGeo, brassMat, 1.04, false);
    frame.position.set(0, 1.02, zSide * 0.44);

    const badge = new THREE.Mesh(badgeGeo, plateMat);
    badge.position.set(0, 1.02, zSide * 0.475);
    if (zSide < 0) badge.rotation.y = Math.PI;
    anvilBody.add(badge);

    for (const rx of [-0.42, 0.42]) {
      for (const ry of [0.85, 1.19]) {
        const rivet = new THREE.Mesh(rivetGeo, darkIronMat);
        rivet.position.set(rx, ry, zSide * 0.475);
        anvilBody.add(rivet);
      }
    }
  }

  const shadowGeo = new THREE.CircleGeometry(1.15, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  const ringGeo = new THREE.PlaneGeometry(2.3, 2.3);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    map: warningTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const warningRing = new THREE.Mesh(ringGeo, ringMat);
  warningRing.position.y = 0.04;
  root.add(warningRing);

  const shockGeo = new THREE.PlaneGeometry(3.4, 3.4);
  shockGeo.rotateX(-Math.PI / 2);
  const shockMat = new THREE.MeshBasicMaterial({
    map: shockwaveTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const shockwaveRing = new THREE.Mesh(shockGeo, shockMat);
  shockwaveRing.position.y = 0.05;
  shockwaveRing.visible = false;
  root.add(shockwaveRing);

  return { root, anvilBody, shadowDisc, warningRing, shockwaveRing };
}

/**
 * Creates an AAA sculpted ACME Rocket with LatheGeometry aerodynamic fuselage,
 * riveted hull texture, swept beveled stabilizer fins, dorsal fuel conduits, nozzle bell,
 * and 3-layer plasma exhaust plume.
 */
export function createRocketObstacle(
  gradientMap: THREE.DataTexture,
  rocketHullTex: THREE.CanvasTexture,
): { root: THREE.Group; flameMesh: THREE.Mesh } {
  const root = new THREE.Group();

  const hullMat = new THREE.MeshToonMaterial({
    map: rocketHullTex,
    color: 0xffffff,
    gradientMap,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    metalness: 0.78,
    roughness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.82,
    roughness: 0.24,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    metalness: 0.75,
    roughness: 0.32,
  });
  const redFinMat = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap });

  // 1. Main Cylindrical Rocket Hull (mapped with riveted ACME checkered hull texture)
  const bodyGeo = new THREE.CylinderGeometry(0.37, 0.37, 1.38, 18);
  bodyGeo.rotateX(Math.PI / 2);
  addToonMesh(root, bodyGeo, hullMat, 1.06);

  // 2. Sculpted LatheGeometry Ogive Nosecone (+Z) with blunt brass fuse tip
  const nosePts = [
    new THREE.Vector2(0.375, 0),
    new THREE.Vector2(0.35, 0.22),
    new THREE.Vector2(0.25, 0.48),
    new THREE.Vector2(0.11, 0.72),
    new THREE.Vector2(0.01, 0.82),
  ];
  const noseGeo = new THREE.LatheGeometry(nosePts, 16);
  noseGeo.rotateX(Math.PI / 2);
  const nose = addToonMesh(root, noseGeo, noseMat, 1.06);
  nose.position.z = 0.68;

  const brassRing = addToonMesh(
    root,
    new THREE.TorusGeometry(0.375, 0.035, 8, 18),
    brassMat,
    1.06,
    false,
  );
  brassRing.position.z = 0.68;

  const tipCap = addToonMesh(
    root,
    new THREE.SphereGeometry(0.075, 10, 8),
    redFinMat,
    1.08,
    false,
  );
  tipCap.position.z = 1.48;

  // 3. 4 Swept Beveled Stabilizer Fins (ExtrudeGeometry)
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.46, 0.05);
  finShape.lineTo(0.32, 0.46);
  finShape.lineTo(-0.08, 0.46);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    steps: 1,
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  finGeo.translate(-0.2, 0, -0.03);
  finGeo.rotateY(Math.PI / 2);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const pivot = new THREE.Group();
    pivot.rotation.z = angle;
    const fin = addToonMesh(pivot, finGeo, i % 2 === 0 ? redFinMat : noseMat, 1.06);
    fin.position.set(0, 0.34, -0.48);
    root.add(pivot);
  }

  // 4. Twin Lateral Fuel Conduits + Top Pressure Gauge
  const pipeGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.15, 8);
  pipeGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const pipe = addToonMesh(root, pipeGeo, brassMat, 1.08, false);
    pipe.position.set(side * 0.39, 0, 0);
  }

  const gaugeBody = addToonMesh(
    root,
    new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10),
    brassMat,
    1.08,
    false,
  );
  gaugeBody.position.set(0, 0.41, 0.25);

  // 5. Flared De Laval Exhaust Bell Nozzle (-Z)
  const bellPts = [
    new THREE.Vector2(0.36, 0),
    new THREE.Vector2(0.24, -0.14),
    new THREE.Vector2(0.33, -0.34),
    new THREE.Vector2(0.28, -0.34),
  ];
  const nozzleGeo = new THREE.LatheGeometry(bellPts, 14);
  nozzleGeo.rotateX(Math.PI / 2);
  const nozzle = addToonMesh(root, nozzleGeo, gunmetalMat, 1.06);
  nozzle.position.z = -0.68;

  // 6. 3-Layer High-Energy Rocket Exhaust Plume
  const flameGeo = new THREE.ConeGeometry(0.34, 1.25, 12);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.9,
  });
  const flameMesh = new THREE.Mesh(flameGeo, flameMat);
  flameMesh.position.z = -1.55;
  root.add(flameMesh);

  const midFlameGeo = new THREE.ConeGeometry(0.23, 0.95, 10);
  midFlameGeo.rotateX(-Math.PI / 2);
  const midFlame = new THREE.Mesh(
    midFlameGeo,
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  midFlame.position.z = 0.14;
  flameMesh.add(midFlame);

  const coreGeo = new THREE.ConeGeometry(0.12, 0.62, 8);
  coreGeo.rotateX(-Math.PI / 2);
  const coreMesh = new THREE.Mesh(
    coreGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  coreMesh.position.z = 0.28;
  flameMesh.add(coreMesh);

  return { root, flameMesh };
}

/**
 * Creates a detailed 3D framed ACME TNT Dynamite Crate with corner timber posts,
 * diagonal braces, riveted iron corner brackets, 5-stick dynamite bundle,
 * coiled TubeGeometry fuse, and dual-flare animated spark.
 */
export function createTntObstacle(
  gradientMap: THREE.DataTexture,
  tntTex: THREE.CanvasTexture,
  hazardTex: THREE.CanvasTexture,
): { root: THREE.Group; sparkMesh: THREE.Mesh } {
  const root = new THREE.Group();

  const crateMat = new THREE.MeshToonMaterial({ map: tntTex, color: 0xffffff, gradientMap });
  const timberMat = new THREE.MeshToonMaterial({ color: 0x854d1e, gradientMap });
  const ironBracketMat = new THREE.MeshStandardMaterial({
    color: 0x292524,
    metalness: 0.65,
    roughness: 0.4,
  });
  const stickMat = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap });
  const fuseMat = new THREE.MeshToonMaterial({ color: 0xe7d3a7, gradientMap });
  const hazardMat = new THREE.MeshToonMaterial({ map: hazardTex, color: 0xffffff, gradientMap });

  // 1. Recessed Inner Plank Core
  const coreGeo = new THREE.BoxGeometry(1.16, 1.08, 1.16);
  const core = addToonMesh(root, coreGeo, crateMat, 1.03);
  core.position.y = 0.58;

  // 2. 3D Timber Frame Posts & Top/Bottom Rails
  const postGeo = new THREE.BoxGeometry(0.16, 1.18, 0.16);
  for (const px of [-0.56, 0.56]) {
    for (const pz of [-0.56, 0.56]) {
      const post = addToonMesh(root, postGeo, timberMat, 1.05);
      post.position.set(px, 0.59, pz);
    }
  }

  const railXGeo = new THREE.BoxGeometry(1.28, 0.14, 0.16);
  const railZGeo = new THREE.BoxGeometry(0.16, 0.14, 1.28);
  for (const ry of [0.09, 1.12]) {
    for (const s of [-0.56, 0.56]) {
      const rx = addToonMesh(root, railXGeo, timberMat, 1.04);
      rx.position.set(0, ry, s);
      const rz = addToonMesh(root, railZGeo, timberMat, 1.04);
      rz.position.set(s, ry, 0);
    }
  }

  // 3. Riveted Iron Corner L-Brackets on all 8 corners
  const bracketGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  for (const bx of [-0.56, 0.56]) {
    for (const by of [0.1, 1.1]) {
      for (const bz of [-0.56, 0.56]) {
        const br = addToonMesh(root, bracketGeo, ironBracketMat, 1.06, false);
        br.position.set(bx, by, bz);
      }
    }
  }

  // 4. Hazard Trim Strip on Front Top Rim
  const hazStrip = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.11, 0.04), hazardMat);
  hazStrip.position.set(0, 1.12, 0.64);
  root.add(hazStrip);

  // 5. 5-Stick Bound Dynamite Cluster + Blasting Collar on Crate Lid
  const stickGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.42, 10);
  const offsets: Array<[number, number]> = [
    [0, 0],
    [-0.22, -0.06],
    [0.22, -0.06],
    [-0.12, 0.14],
    [0.12, 0.14],
  ];
  for (const [sx, sz] of offsets) {
    const stick = addToonMesh(root, stickGeo, stickMat, 1.06);
    stick.position.set(sx, 1.28, sz);
  }

  const tapeBand = addToonMesh(
    root,
    new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14),
    ironBracketMat,
    1.05,
    false,
  );
  tapeBand.position.set(0, 1.31, 0.02);

  // 6. Braided Coiled Fuse Curve + Multi-Point Star Spark
  const fusePts = [
    new THREE.Vector3(0, 1.48, 0),
    new THREE.Vector3(0.08, 1.62, 0.06),
    new THREE.Vector3(-0.06, 1.74, -0.04),
    new THREE.Vector3(0.04, 1.86, 0.02),
  ];
  const fuseCurve = new THREE.CatmullRomCurve3(fusePts);
  const fuseMesh = addToonMesh(
    root,
    new THREE.TubeGeometry(fuseCurve, 14, 0.032, 6, false),
    fuseMat,
    1.1,
    false,
  );
  fuseMesh.position.y = 0;

  const sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
  sparkMesh.position.set(0.04, 1.88, 0.02);

  const innerSpark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.72 }),
  );
  innerSpark.rotation.y = Math.PI / 4;
  sparkMesh.add(innerSpark);
  root.add(sparkMesh);

  return { root, sparkMesh };
}

/**
 * Creates a composite AAA Painted Tunnel Wall obstacle spanning all 3 lanes
 * with stratified cliff buttresses, timber mine-portal beams, hazard sawhorse, and beacon lights.
 */
export function createTunnelWallObstacle(
  gradientMap: THREE.DataTexture,
  rockTex: THREE.CanvasTexture,
  duckSignTex: THREE.CanvasTexture,
  jumpSignTex: THREE.CanvasTexture,
  hazardTex: THREE.CanvasTexture,
  acmeTex: THREE.CanvasTexture,
): {
  root: THREE.Group;
  pillars: THREE.Group[];
  archGroup: THREE.Group;
  lintelGroup: THREE.Group;
  lowBarGroup: THREE.Group;
  signMesh: THREE.Mesh;
  configure: (openLane: -1 | 0 | 1, mode: 'duck' | 'jump') => void;
} {
  const root = new THREE.Group();
  const rockMat = new THREE.MeshToonMaterial({
    map: rockTex,
    color: 0xffffff,
    gradientMap,
  });
  const darkTunnelMat = new THREE.MeshBasicMaterial({ color: 0x110812 });
  const timberMat = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3f3f46,
    metalness: 0.7,
    roughness: 0.35,
  });
  const hazardMat = new THREE.MeshToonMaterial({ map: hazardTex, color: 0xffffff, gradientMap });
  const acmeMat = new THREE.MeshToonMaterial({ map: acmeTex, color: 0xffffff, gradientMap });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffae19 });

  const laneX = [-3.2, 0, 3.2];

  const pillars: THREE.Group[] = laneX.map(() => {
    const p = new THREE.Group();
    const mainGeo = new THREE.BoxGeometry(3.05, 4.6, 1.3);
    const main = addToonMesh(p, mainGeo, rockMat, 1.03);
    main.position.y = 2.3;

    // Stratified sandstone rock ledges & cap
    const ledgeGeo = new THREE.BoxGeometry(3.22, 0.52, 1.48);
    const ledge = addToonMesh(p, ledgeGeo, rockMat, 1.03);
    ledge.position.set(0, 3.35, 0);

    const capGeo = new THREE.BoxGeometry(2.65, 0.85, 1.18);
    const cap = addToonMesh(p, capGeo, rockMat, 1.04);
    cap.position.set(0.08, 4.88, 0);

    // Timber mine-portal frame around fake painted tunnel
    const beamPostGeo = new THREE.BoxGeometry(0.24, 2.25, 0.24);
    const postL = addToonMesh(p, beamPostGeo, timberMat, 1.05, false);
    postL.position.set(-1.12, 1.12, 0.68);
    const postR = addToonMesh(p, beamPostGeo, timberMat, 1.05, false);
    postR.position.set(1.12, 1.12, 0.68);
    const beamTop = addToonMesh(
      p,
      new THREE.BoxGeometry(2.58, 0.26, 0.28),
      timberMat,
      1.05,
      false,
    );
    beamTop.position.set(0, 2.32, 0.7);

    // Painted fake dark tunnel arch
    const fakeArchGeo = new THREE.CircleGeometry(1.0, 16, 0, Math.PI);
    const fakeArch = new THREE.Mesh(fakeArchGeo, darkTunnelMat);
    fakeArch.position.set(0, 1.15, 0.67);
    p.add(fakeArch);

    const fakeBaseGeo = new THREE.PlaneGeometry(2.0, 1.15);
    const fakeBase = new THREE.Mesh(fakeBaseGeo, darkTunnelMat);
    fakeBase.position.set(0, 0.58, 0.67);
    p.add(fakeBase);

    root.add(p);
    return p;
  });

  const archGroup = new THREE.Group();
  root.add(archGroup);

  // Open archway rock jambs + timber reinforcement posts & diagonal knee braces
  const jambGeo = new THREE.BoxGeometry(0.44, 4.6, 1.32);
  const jambL = addToonMesh(archGroup, jambGeo, rockMat, 1.04);
  jambL.position.set(-1.42, 2.3, 0);
  const jambR = addToonMesh(archGroup, jambGeo, rockMat, 1.04);
  jambR.position.set(1.42, 2.3, 0);

  const timberJambGeo = new THREE.BoxGeometry(0.22, 3.25, 0.22);
  const tjL = addToonMesh(archGroup, timberJambGeo, timberMat, 1.06, false);
  tjL.position.set(-1.14, 1.62, 0.58);
  const tjR = addToonMesh(archGroup, timberJambGeo, timberMat, 1.06, false);
  tjR.position.set(1.14, 1.62, 0.58);

  // Angled timber knee braces
  const braceGeo = new THREE.BoxGeometry(0.18, 0.72, 0.18);
  const braceL = addToonMesh(archGroup, braceGeo, timberMat, 1.06, false);
  braceL.position.set(-0.92, 2.95, 0.56);
  braceL.rotation.z = -0.78;
  const braceR = addToonMesh(archGroup, braceGeo, timberMat, 1.06, false);
  braceR.position.set(0.92, 2.95, 0.56);
  braceR.rotation.z = 0.78;

  // High rock bridge + steel gantry top beam + dual amber hazard beacons
  const topBridgeGeo = new THREE.BoxGeometry(3.32, 1.45, 1.34);
  const topBridge = addToonMesh(archGroup, topBridgeGeo, rockMat, 1.03);
  topBridge.position.set(0, 3.92, 0);

  const beaconGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const beaconBaseGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.14, 10);
  for (const bx of [-1.2, 1.2]) {
    const bBase = addToonMesh(archGroup, beaconBaseGeo, steelMat, 1.07, false);
    bBase.position.set(bx, 3.22, 0.72);
    const bulb = new THREE.Mesh(beaconGeo, beaconMat);
    bulb.position.set(bx, 3.36, 0.72);
    archGroup.add(bulb);
  }

  // Mode 1: Low Rock Overhang + Steel I-Beam Hazard Girder (Duck under!)
  const lintelGroup = new THREE.Group();
  const lintelGeo = new THREE.BoxGeometry(2.58, 1.92, 1.22);
  const lintel = addToonMesh(lintelGroup, lintelGeo, rockMat, 1.04);
  lintel.position.set(0, 2.34, 0);

  const girder = addToonMesh(
    lintelGroup,
    new THREE.BoxGeometry(2.68, 0.3, 1.32),
    hazardMat,
    1.04,
  );
  girder.position.set(0, 1.32, 0.04);
  archGroup.add(lintelGroup);

  // Mode 2: ACME Sawhorse Roadblock Barrier (Jump over!)
  const lowBarGroup = new THREE.Group();
  const plank = addToonMesh(
    lowBarGroup,
    new THREE.BoxGeometry(2.62, 0.52, 0.22),
    hazardMat,
    1.05,
  );
  plank.position.set(0, 0.74, 0.14);

  const acmePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.34), acmeMat);
  acmePlate.position.set(0, 0.74, 0.26);
  lowBarGroup.add(acmePlate);

  // Steel A-frame sawhorse legs
  const sawhorseLegGeo = new THREE.BoxGeometry(0.14, 0.92, 0.14);
  for (const lx of [-1.05, 1.05]) {
    const fLeg = addToonMesh(lowBarGroup, sawhorseLegGeo, steelMat, 1.07);
    fLeg.position.set(lx, 0.42, 0.24);
    fLeg.rotation.x = 0.28;
    const bLeg = addToonMesh(lowBarGroup, sawhorseLegGeo, steelMat, 1.07);
    bLeg.position.set(lx, 0.42, -0.22);
    bLeg.rotation.x = -0.28;
  }
  archGroup.add(lowBarGroup);

  const signGeo = new THREE.PlaneGeometry(2.35, 0.95);
  const duckMat = new THREE.MeshBasicMaterial({ map: duckSignTex });
  const jumpMat = new THREE.MeshBasicMaterial({ map: jumpSignTex });
  const signMesh = new THREE.Mesh(signGeo, duckMat);
  signMesh.position.set(0, 2.35, 0.68);
  archGroup.add(signMesh);

  const configure = (openLane: -1 | 0 | 1, mode: 'duck' | 'jump') => {
    const openIdx = openLane + 1;
    pillars.forEach((p, idx) => {
      p.visible = idx !== openIdx;
      p.position.x = laneX[idx];
    });
    archGroup.position.x = laneX[openIdx];
    lintelGroup.visible = mode === 'duck';
    lowBarGroup.visible = mode === 'jump';
    signMesh.material = mode === 'duck' ? duckMat : jumpMat;
    signMesh.position.y = mode === 'duck' ? 2.15 : 3.72;
  };

  return {
    root,
    pillars,
    archGroup,
    lintelGroup,
    lowBarGroup,
    signMesh,
    configure,
  };
}

/**
 * Creates a collectible golden Birdseed (Alpiste) bowl with spilled seeds, halo ring & mini ALPISTE signpost.
 */
export function createSeedPileModel(
  gradientMap: THREE.DataTexture,
  signTex?: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    gradientMap,
  });
  const bowlMat = new THREE.MeshToonMaterial({ color: 0xb45309, gradientMap });
  const woodMat = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap });

  const bowlGeo = new THREE.CylinderGeometry(0.46, 0.3, 0.24, 12);
  const bowl = addToonMesh(group, bowlGeo, bowlMat, 1.07);
  bowl.position.y = 0.35;

  const moundGeo = new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const mound = addToonMesh(group, moundGeo, goldMat, 1.07);
  mound.position.y = 0.45;

  const haloGeo = new THREE.TorusGeometry(0.56, 0.045, 8, 20);
  const halo = new THREE.Mesh(
    haloGeo,
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  halo.position.y = 0.65;
  halo.rotation.x = Math.PI / 2;
  group.add(halo);

  if (signTex) {
    const stake = addToonMesh(
      group,
      new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6),
      woodMat,
      1.08,
      false,
    );
    stake.position.set(0.44, 0.48, 0);
    stake.rotation.z = -0.14;

    const board = addToonMesh(
      group,
      new THREE.BoxGeometry(0.58, 0.28, 0.05),
      woodMat,
      1.07,
      false,
    );
    board.position.set(0.48, 0.8, 0);
    board.rotation.z = -0.14;

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.24),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    face.position.set(0.48, 0.8, 0.03);
    face.rotation.z = -0.14;
    group.add(face);
  }

  return group;
}

/**
 * Creates a Monument Valley "Mitten" flat-topped sandstone mesa with iconic side-spire & cartoon ink outlines.
 */
export function createMesaModel(
  gradientMap: THREE.DataTexture,
  rockTex: THREE.CanvasTexture,
  scaleFactor = 1,
): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({
    map: rockTex,
    color: 0xffffff,
    gradientMap,
  });

  const baseGeo = new THREE.CylinderGeometry(7.5, 11.8, 5.5, 8);
  const base = addToonMesh(group, baseGeo, mat, 1.03, false);
  base.position.y = 2.75;

  const midGeo = new THREE.CylinderGeometry(5.1, 6.8, 11.0, 7);
  const mid = addToonMesh(group, midGeo, mat, 1.03, false);
  mid.position.y = 10.5;
  mid.rotation.y = 0.4;

  const topGeo = new THREE.CylinderGeometry(4.3, 5.0, 3.8, 7);
  const top = addToonMesh(group, topGeo, mat, 1.035, false);
  top.position.y = 17.5;
  top.rotation.y = 0.2;

  // Classic Monument Valley "Mitten" thumb spire protruding off the shoulder
  const thumbGeo = new THREE.CylinderGeometry(1.15, 2.2, 8.2, 6);
  const thumb = addToonMesh(group, thumbGeo, mat, 1.04, false);
  thumb.position.set(-5.9, 9.2, 1.1);
  thumb.rotation.z = 0.08;

  group.scale.setScalar(scaleFactor);
  return group;
}

/**
 * Creates a towering Monument Valley red sandstone natural rock arch spanning high over the highway.
 */
export function createSandstoneArchModel(
  gradientMap: THREE.DataTexture,
  rockTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({
    map: rockTex,
    color: 0xffffff,
    gradientMap,
  });

  // Left & right massive rock abutment pillars far outside the 11.6m road
  const legGeo = new THREE.CylinderGeometry(3.2, 5.2, 13.5, 7);
  const legL = addToonMesh(group, legGeo, mat, 1.03, false);
  legL.position.set(-14.5, 6.5, 0);
  legL.rotation.z = -0.18;

  const legR = addToonMesh(group, legGeo, mat, 1.03, false);
  legR.position.set(14.5, 6.5, 0);
  legR.rotation.z = 0.18;

  // Sweeping red sandstone arch span (crown clears y ~ 14..18m, completely above camera)
  const archPts = [
    new THREE.Vector3(-13.8, 11.5, 0),
    new THREE.Vector3(-8.5, 15.8, 0.3),
    new THREE.Vector3(0, 17.6, 0),
    new THREE.Vector3(8.5, 15.8, -0.3),
    new THREE.Vector3(13.8, 11.5, 0),
  ];
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const spanGeo = new THREE.TubeGeometry(archCurve, 22, 2.25, 7, false);
  spanGeo.scale(1, 0.88, 1.25);
  addToonMesh(group, spanGeo, mat, 1.035, false);

  return group;
}

/**
 * Creates an ink-outlined cartoon desert sky cloud cluster.
 */
export function createCartoonCloudModel(gradientMap: THREE.DataTexture): THREE.Group {
  const group = new THREE.Group();
  const cloudMat = new THREE.MeshToonMaterial({
    color: 0xfffdf5,
    emissive: 0xffe8c2,
    emissiveIntensity: 0.22,
    gradientMap,
  });

  const puffs: Array<[number, number, number, number]> = [
    [0, 0.5, 0, 2.3],
    [-2.1, -0.1, 0.2, 1.65],
    [2.0, 0.05, -0.15, 1.75],
    [-0.95, 0.9, -0.2, 1.55],
    [1.05, 0.85, 0.2, 1.45],
  ];
  for (const [x, y, z, r] of puffs) {
    const geo = new THREE.SphereGeometry(r, 12, 10);
    geo.scale(1.25, 0.82, 0.9);
    const puff = addToonMesh(group, geo, cloudMat, 1.05, false);
    puff.position.set(x, y, z);
  }
  return group;
}

/**
 * Creates a rolling desert tumbleweed sphere built from crisscrossed thorny twig loops.
 */
export function createTumbleweedModel(gradientMap: THREE.DataTexture): THREE.Group {
  const group = new THREE.Group();
  const twigMat = new THREE.MeshToonMaterial({ color: 0xa16228, gradientMap });

  const ringGeo = new THREE.TorusGeometry(0.46, 0.042, 6, 14);
  const rotations: Array<[number, number, number]> = [
    [0, 0, 0],
    [Math.PI / 2, 0.3, 0],
    [0.4, Math.PI / 2, 0.2],
    [0.85, 0.7, 0.5],
    [-0.6, 0.4, 0.9],
  ];
  for (const [rx, ry, rz] of rotations) {
    const ring = addToonMesh(group, ringGeo, twigMat, 1.08, false);
    ring.rotation.set(rx, ry, rz);
  }
  return group;
}

/**
 * Creates a weathered "RUTA ACME 66" roadside highway sign on twin wooden posts.
 */
export function createHighwaySignModel(
  gradientMap: THREE.DataTexture,
  signTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap });

  const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 2.9, 8);
  const postL = addToonMesh(group, postGeo, woodMat, 1.07, false);
  postL.position.set(-0.65, 1.45, 0);
  const postR = addToonMesh(group, postGeo, woodMat, 1.07, false);
  postR.position.set(0.65, 1.45, 0);

  const boardGeo = new THREE.BoxGeometry(2.25, 1.68, 0.14);
  const board = addToonMesh(group, boardGeo, woodMat, 1.05, false);
  board.position.set(0, 2.55, 0);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(2.12, 1.56),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  face.position.set(0, 2.55, 0.08);
  group.add(face);

  return group;
}

/**
 * Creates a small cartoon desert stone cluster with crisp ink outlines.
 */
export function createDesertStoneModel(gradientMap: THREE.DataTexture): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshToonMaterial({ color: 0xb85d35, gradientMap });

  const mainGeo = new THREE.DodecahedronGeometry(0.45, 0);
  mainGeo.scale(1.3, 0.72, 1.0);
  const main = addToonMesh(group, mainGeo, stoneMat, 1.12, false);
  main.position.y = 0.22;

  const sideGeo = new THREE.DodecahedronGeometry(0.26, 0);
  const side = addToonMesh(group, sideGeo, stoneMat, 1.14, false);
  side.position.set(0.45, 0.14, 0.18);

  return group;
}

/**
 * Creates an AAA engineered Giant ACME Spring Launcher Pad with octagonal bolted base,
 * hazard chevron collar, dual chrome guide rods, glossy coil, and bullseye cushion pad.
 */
export function createGiantSpringObstacle(
  gradientMap: THREE.DataTexture,
  acmeTex: THREE.CanvasTexture,
  hazardTex: THREE.CanvasTexture,
): { root: THREE.Group; coilGroup: THREE.Group } {
  const root = new THREE.Group();

  const redMat = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    metalness: 0.85,
    roughness: 0.18,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.82,
    roughness: 0.22,
  });
  const yellowMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap });
  const acmeMat = new THREE.MeshToonMaterial({ map: acmeTex, color: 0xffffff, gradientMap });
  const hazardMat = new THREE.MeshToonMaterial({ map: hazardTex, color: 0xffffff, gradientMap });

  // Heavy octagonal ACME base plinth + hazard chevron collar + 6 hex anchor bolts
  const baseGeo = new THREE.CylinderGeometry(0.92, 1.04, 0.24, 8);
  const base = addToonMesh(root, baseGeo, redMat, 1.06);
  base.position.y = 0.12;

  const collarGeo = new THREE.CylinderGeometry(0.84, 0.88, 0.12, 16);
  const collar = addToonMesh(root, collarGeo, hazardMat, 1.05, false);
  collar.position.y = 0.28;

  const boltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.08, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const bolt = addToonMesh(root, boltGeo, brassMat, 1.08, false);
    bolt.position.set(Math.cos(a) * 0.82, 0.26, Math.sin(a) * 0.82);
  }

  // Dual lateral shock-absorber guide pistons
  const guideGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.72, 8);
  const sleeveGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.34, 8);
  for (const gx of [-0.68, 0.68]) {
    const sleeve = addToonMesh(root, sleeveGeo, brassMat, 1.08, false);
    sleeve.position.set(gx, 0.38, 0);
    const rod = addToonMesh(root, guideGeo, chromeMat, 1.08, false);
    rod.position.set(gx, 0.62, 0);
  }

  const badgeFrame = addToonMesh(
    root,
    new THREE.BoxGeometry(0.98, 0.44, 0.06),
    brassMat,
    1.05,
    false,
  );
  badgeFrame.position.set(0, 0.28, 0.9);
  badgeFrame.rotation.x = -0.35;

  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.36), acmeMat);
  badge.position.set(0, 0.295, 0.935);
  badge.rotation.x = -0.35;
  root.add(badge);

  // High-resolution helical chrome spring inside animated coilGroup
  const coilGroup = new THREE.Group();
  coilGroup.position.y = 0.28;
  root.add(coilGroup);

  const points: THREE.Vector3[] = [];
  const turns = 4.5;
  const totalPts = 64;
  for (let i = 0; i <= totalPts; i++) {
    const t = i / totalPts;
    const angle = t * Math.PI * 2 * turns;
    const radius = 0.56 - t * 0.08;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, t * 1.24, Math.sin(angle) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const coilGeo = new THREE.TubeGeometry(curve, 58, 0.115, 10, false);
  addToonMesh(coilGroup, coilGeo, chromeMat, 1.1);

  // Top multi-layered bullseye bumper cushion pad
  const steelPlate = addToonMesh(
    coilGroup,
    new THREE.CylinderGeometry(0.84, 0.72, 0.14, 16),
    chromeMat,
    1.06,
  );
  steelPlate.position.y = 1.24;

  const padGeo = new THREE.CylinderGeometry(0.82, 0.84, 0.18, 16);
  const pad = addToonMesh(coilGroup, padGeo, yellowMat, 1.06);
  pad.position.y = 1.38;

  const targetOuter = addToonMesh(
    coilGroup,
    new THREE.CylinderGeometry(0.54, 0.54, 0.06, 14),
    redMat,
    1.04,
    false,
  );
  targetOuter.position.y = 1.49;

  const targetInner = addToonMesh(
    coilGroup,
    new THREE.CylinderGeometry(0.24, 0.24, 0.04, 12),
    yellowMat,
    1.04,
    false,
  );
  targetInner.position.y = 1.53;

  return { root, coilGroup };
}

/**
 * Creates a detailed single-lane Painted Fake Tunnel Cliff Monolith with stratified
 * side boulders, wooden timber arch frame, ACME paint bucket with wire handle,
 * glossy paint spill puddle, and leaning paintbrush.
 */
export function createFakeTunnelObstacle(
  gradientMap: THREE.DataTexture,
  rockTex: THREE.CanvasTexture,
  muralTex: THREE.CanvasTexture,
  acmeTex: THREE.CanvasTexture,
): THREE.Group {
  const root = new THREE.Group();
  const rockMat = new THREE.MeshToonMaterial({ map: rockTex, color: 0xffffff, gradientMap });
  const muralMat = new THREE.MeshBasicMaterial({ map: muralTex });
  const timberMat = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap });
  const bucketMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.72,
    roughness: 0.28,
  });
  const acmeMat = new THREE.MeshToonMaterial({ map: acmeTex, color: 0xffffff, gradientMap });
  const paintMat = new THREE.MeshBasicMaterial({ color: 0x0f0b0a });
  const woodHandleMat = new THREE.MeshToonMaterial({ color: 0xd97706, gradientMap });

  // Main sandstone monolith + stratified stepped cliff side boulders
  const wallGeo = new THREE.BoxGeometry(2.65, 3.7, 1.24);
  const wall = addToonMesh(root, wallGeo, rockMat, 1.045);
  wall.position.y = 1.85;

  const buttressL = addToonMesh(
    root,
    new THREE.CylinderGeometry(0.45, 0.72, 2.35, 6),
    rockMat,
    1.05,
  );
  buttressL.position.set(-1.26, 1.15, -0.08);

  const buttressR = addToonMesh(
    root,
    new THREE.CylinderGeometry(0.4, 0.65, 1.9, 6),
    rockMat,
    1.05,
  );
  buttressR.position.set(1.24, 0.95, -0.1);

  const crestGeo = new THREE.BoxGeometry(2.15, 0.68, 1.08);
  const crest = addToonMesh(root, crestGeo, rockMat, 1.05);
  crest.position.set(0.08, 3.92, 0);

  const capStone = addToonMesh(
    root,
    new THREE.DodecahedronGeometry(0.55, 0),
    rockMat,
    1.06,
  );
  capStone.scale.set(1.4, 0.7, 1.0);
  capStone.position.set(-0.55, 4.35, 0.05);

  // Painted false tunnel optical illusion mural on front (+Z) face
  const muralGeo = new THREE.PlaneGeometry(2.45, 3.45);
  const mural = new THREE.Mesh(muralGeo, muralMat);
  mural.position.set(0, 1.73, 0.635);
  root.add(mural);

  // Wooden framing stakes propped along the mural edges
  const stakeGeo = new THREE.BoxGeometry(0.16, 2.4, 0.16);
  const stakeL = addToonMesh(root, stakeGeo, timberMat, 1.06, false);
  stakeL.position.set(-1.18, 1.2, 0.64);
  const stakeR = addToonMesh(root, stakeGeo, timberMat, 1.06, false);
  stakeR.position.set(1.18, 1.2, 0.64);

  // Detailed ACME Black Paint Bucket + Wire Handle + Paint Puddle + Paintbrush
  const bucketX = 0.94;
  const bucketZ = 0.92;
  const bucket = addToonMesh(
    root,
    new THREE.CylinderGeometry(0.24, 0.19, 0.38, 12),
    bucketMat,
    1.08,
  );
  bucket.position.set(bucketX, 0.19, bucketZ);

  const labelBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.205, 0.18, 12, 1, true),
    acmeMat,
  );
  labelBand.position.set(bucketX, 0.19, bucketZ);
  root.add(labelBand);

  const paintTop = new THREE.Mesh(new THREE.CircleGeometry(0.21, 12), paintMat);
  paintTop.rotation.x = -Math.PI / 2;
  paintTop.position.set(bucketX, 0.385, bucketZ);
  root.add(paintTop);

  // Wire bail handle arc
  const handlePts = [
    new THREE.Vector3(-0.23, 0.36, 0),
    new THREE.Vector3(-0.18, 0.56, 0.12),
    new THREE.Vector3(0.18, 0.56, 0.12),
    new THREE.Vector3(0.23, 0.36, 0),
  ];
  const handleCurve = new THREE.CatmullRomCurve3(handlePts);
  const handle = addToonMesh(
    root,
    new THREE.TubeGeometry(handleCurve, 12, 0.018, 6, false),
    bucketMat,
    1.1,
    false,
  );
  handle.position.set(bucketX, 0, bucketZ);

  // Spilled black paint puddle on asphalt
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.38, 12), paintMat);
  puddle.rotation.x = -Math.PI / 2;
  puddle.scale.set(1.3, 0.85, 1);
  puddle.position.set(bucketX - 0.18, 0.035, bucketZ + 0.18);
  root.add(puddle);

  // Leaning wooden paintbrush resting in bucket
  const brushGroup = new THREE.Group();
  brushGroup.position.set(bucketX + 0.05, 0.4, bucketZ);
  brushGroup.rotation.z = -0.52;
  brushGroup.rotation.x = 0.25;
  const brushHandle = addToonMesh(
    brushGroup,
    new THREE.CylinderGeometry(0.025, 0.035, 0.42, 6),
    woodHandleMat,
    1.1,
    false,
  );
  brushHandle.position.y = 0.18;
  const bristles = addToonMesh(
    brushGroup,
    new THREE.BoxGeometry(0.09, 0.12, 0.04),
    paintMat,
    1.0,
    false,
  );
  bristles.position.y = -0.05;
  root.add(brushGroup);

  return root;
}

/**
 * Creates a stylized Saguaro desert cactus (5-part composite).
 */
export function createCactusModel(gradientMap: THREE.DataTexture): THREE.Group {
  const group = new THREE.Group();
  const cactusMat = new THREE.MeshToonMaterial({ color: 0x2f9e44, gradientMap });

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.38, 3.4, 10);
  const trunk = addToonMesh(group, trunkGeo, cactusMat, 1.07);
  trunk.position.y = 1.7;

  const capGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const cap = addToonMesh(group, capGeo, cactusMat, 1.07, false);
  cap.position.y = 3.4;

  const armHGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.9, 8);
  const armVGeo = new THREE.CylinderGeometry(0.2, 0.2, 1.15, 8);
  const armCapGeo = new THREE.SphereGeometry(0.2, 8, 8);

  const lH = addToonMesh(group, armHGeo, cactusMat, 1.07);
  lH.rotation.z = Math.PI / 2;
  lH.position.set(-0.55, 1.85, 0);
  const lV = addToonMesh(group, armVGeo, cactusMat, 1.07);
  lV.position.set(-0.95, 2.38, 0);
  const lC = addToonMesh(group, armCapGeo, cactusMat, 1.07, false);
  lC.position.set(-0.95, 2.95, 0);

  const rH = addToonMesh(group, armHGeo, cactusMat, 1.07);
  rH.rotation.z = Math.PI / 2;
  rH.position.set(0.55, 1.35, 0);
  const rV = addToonMesh(group, armVGeo, cactusMat, 1.07);
  rV.position.set(0.95, 1.88, 0);
  const rC = addToonMesh(group, armCapGeo, cactusMat, 1.07, false);
  rC.position.set(0.95, 2.45, 0);

  return group;
}
