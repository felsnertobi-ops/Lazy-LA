/* Polish railway signals for the Łazy ŁA sim. Plain script: load after three.min.js. See LAZY-HANDOFF.txt */
(function () {
'use strict';
const { BufferAttribute, BufferGeometry, Float32BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute, Vector3 } = THREE;
function mergeGeometries( geometries, useGroups = false ) {

	const isIndexed = geometries[ 0 ].index !== null;

	const attributesUsed = new Set( Object.keys( geometries[ 0 ].attributes ) );
	const morphAttributesUsed = new Set( Object.keys( geometries[ 0 ].morphAttributes ) );

	const attributes = {};
	const morphAttributes = {};

	const morphTargetsRelative = geometries[ 0 ].morphTargetsRelative;

	const mergedGeometry = new BufferGeometry();

	let offset = 0;

	for ( let i = 0; i < geometries.length; ++ i ) {

		const geometry = geometries[ i ];
		let attributesCount = 0;

		// ensure that all geometries are indexed, or none

		if ( isIndexed !== ( geometry.index !== null ) ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' + i + '. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.' );
			return null;

		}

		// gather attributes, exit early if they're different

		for ( const name in geometry.attributes ) {

			if ( ! attributesUsed.has( name ) ) {

				console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' + i + '. All geometries must have compatible attributes; make sure "' + name + '" attribute exists among all geometries, or in none of them.' );
				return null;

			}

			if ( attributes[ name ] === undefined ) attributes[ name ] = [];

			attributes[ name ].push( geometry.attributes[ name ] );

			attributesCount ++;

		}

		// ensure geometries have the same number of attributes

		if ( attributesCount !== attributesUsed.size ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' + i + '. Make sure all geometries have the same number of attributes.' );
			return null;

		}

		// gather morph attributes, exit early if they're different

		if ( morphTargetsRelative !== geometry.morphTargetsRelative ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' + i + '. .morphTargetsRelative must be consistent throughout all geometries.' );
			return null;

		}

		for ( const name in geometry.morphAttributes ) {

			if ( ! morphAttributesUsed.has( name ) ) {

				console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' + i + '.  .morphAttributes must be consistent throughout all geometries.' );
				return null;

			}

			if ( morphAttributes[ name ] === undefined ) morphAttributes[ name ] = [];

			morphAttributes[ name ].push( geometry.morphAttributes[ name ] );

		}

		if ( useGroups ) {

			let count;

			if ( isIndexed ) {

				count = geometry.index.count;

			} else if ( geometry.attributes.position !== undefined ) {

				count = geometry.attributes.position.count;

			} else {

				console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' + i + '. The geometry must have either an index or a position attribute' );
				return null;

			}

			mergedGeometry.addGroup( offset, count, i );

			offset += count;

		}

	}

	// merge indices

	if ( isIndexed ) {

		let indexOffset = 0;
		const mergedIndex = [];

		for ( let i = 0; i < geometries.length; ++ i ) {

			const index = geometries[ i ].index;

			for ( let j = 0; j < index.count; ++ j ) {

				mergedIndex.push( index.getX( j ) + indexOffset );

			}

			indexOffset += geometries[ i ].attributes.position.count;

		}

		mergedGeometry.setIndex( mergedIndex );

	}

	// merge attributes

	for ( const name in attributes ) {

		const mergedAttribute = mergeAttributes( attributes[ name ] );

		if ( ! mergedAttribute ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ' + name + ' attribute.' );
			return null;

		}

		mergedGeometry.setAttribute( name, mergedAttribute );

	}

	// merge morph attributes

	for ( const name in morphAttributes ) {

		const numMorphTargets = morphAttributes[ name ][ 0 ].length;

		if ( numMorphTargets === 0 ) break;

		mergedGeometry.morphAttributes = mergedGeometry.morphAttributes || {};
		mergedGeometry.morphAttributes[ name ] = [];

		for ( let i = 0; i < numMorphTargets; ++ i ) {

			const morphAttributesToMerge = [];

			for ( let j = 0; j < morphAttributes[ name ].length; ++ j ) {

				morphAttributesToMerge.push( morphAttributes[ name ][ j ][ i ] );

			}

			const mergedMorphAttribute = mergeAttributes( morphAttributesToMerge );

			if ( ! mergedMorphAttribute ) {

				console.error( 'THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ' + name + ' morphAttribute.' );
				return null;

			}

			mergedGeometry.morphAttributes[ name ].push( mergedMorphAttribute );

		}

	}

	return mergedGeometry;

}
function mergeAttributes( attributes ) {

	let TypedArray;
	let itemSize;
	let normalized;
	let gpuType = - 1;
	let arrayLength = 0;

	for ( let i = 0; i < attributes.length; ++ i ) {

		const attribute = attributes[ i ];

		if ( TypedArray === undefined ) TypedArray = attribute.array.constructor;
		if ( TypedArray !== attribute.array.constructor ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.' );
			return null;

		}

		if ( itemSize === undefined ) itemSize = attribute.itemSize;
		if ( itemSize !== attribute.itemSize ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.' );
			return null;

		}

		if ( normalized === undefined ) normalized = attribute.normalized;
		if ( normalized !== attribute.normalized ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.' );
			return null;

		}

		if ( gpuType === - 1 ) gpuType = attribute.gpuType;
		if ( gpuType !== attribute.gpuType ) {

			console.error( 'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.' );
			return null;

		}

		arrayLength += attribute.count * itemSize;

	}

	const array = new TypedArray( arrayLength );
	const result = new BufferAttribute( array, itemSize, normalized );
	let offset = 0;

	for ( let i = 0; i < attributes.length; ++ i ) {

		const attribute = attributes[ i ];
		if ( attribute.isInterleavedBufferAttribute ) {

			const tupleOffset = offset / itemSize;
			for ( let j = 0, l = attribute.count; j < l; j ++ ) {

				for ( let c = 0; c < itemSize; c ++ ) {

					const value = attribute.getComponent( j, c );
					result.setComponent( j + tupleOffset, c, value );

				}

			}

		} else {

			array.set( attribute.array, offset );

		}

		offset += attribute.count * itemSize;

	}

	if ( gpuType !== undefined ) {

		result.gpuType = gpuType;

	}

	return result;

}
function mergeVertices( geometry, tolerance = 1e-4 ) {

	tolerance = Math.max( tolerance, Number.EPSILON );

	// Generate an index buffer if the geometry doesn't have one, or optimize it
	// if it's already available.
	const hashToIndex = {};
	const indices = geometry.getIndex();
	const positions = geometry.getAttribute( 'position' );
	const vertexCount = indices ? indices.count : positions.count;

	// next value for triangle indices
	let nextIndex = 0;

	// attributes and new attribute arrays
	const attributeNames = Object.keys( geometry.attributes );
	const tmpAttributes = {};
	const tmpMorphAttributes = {};
	const newIndices = [];
	const getters = [ 'getX', 'getY', 'getZ', 'getW' ];
	const setters = [ 'setX', 'setY', 'setZ', 'setW' ];

	// Initialize the arrays, allocating space conservatively. Extra
	// space will be trimmed in the last step.
	for ( let i = 0, l = attributeNames.length; i < l; i ++ ) {

		const name = attributeNames[ i ];
		const attr = geometry.attributes[ name ];

		tmpAttributes[ name ] = new attr.constructor(
			new attr.array.constructor( attr.count * attr.itemSize ),
			attr.itemSize,
			attr.normalized
		);

		const morphAttributes = geometry.morphAttributes[ name ];
		if ( morphAttributes ) {

			if ( ! tmpMorphAttributes[ name ] ) tmpMorphAttributes[ name ] = [];
			morphAttributes.forEach( ( morphAttr, i ) => {

				const array = new morphAttr.array.constructor( morphAttr.count * morphAttr.itemSize );
				tmpMorphAttributes[ name ][ i ] = new morphAttr.constructor( array, morphAttr.itemSize, morphAttr.normalized );

			} );

		}

	}

	// convert the error tolerance to an amount of decimal places to truncate to
	const halfTolerance = tolerance * 0.5;
	const exponent = Math.log10( 1 / tolerance );
	const hashMultiplier = Math.pow( 10, exponent );
	const hashAdditive = halfTolerance * hashMultiplier;
	for ( let i = 0; i < vertexCount; i ++ ) {

		const index = indices ? indices.getX( i ) : i;

		// Generate a hash for the vertex attributes at the current index 'i'
		let hash = '';
		for ( let j = 0, l = attributeNames.length; j < l; j ++ ) {

			const name = attributeNames[ j ];
			const attribute = geometry.getAttribute( name );
			const itemSize = attribute.itemSize;

			for ( let k = 0; k < itemSize; k ++ ) {

				// double tilde truncates the decimal value
				hash += `${ ~ ~ ( attribute[ getters[ k ] ]( index ) * hashMultiplier + hashAdditive ) },`;

			}

		}

		// Add another reference to the vertex if it's already
		// used by another index
		if ( hash in hashToIndex ) {

			newIndices.push( hashToIndex[ hash ] );

		} else {

			// copy data to the new index in the temporary attributes
			for ( let j = 0, l = attributeNames.length; j < l; j ++ ) {

				const name = attributeNames[ j ];
				const attribute = geometry.getAttribute( name );
				const morphAttributes = geometry.morphAttributes[ name ];
				const itemSize = attribute.itemSize;
				const newArray = tmpAttributes[ name ];
				const newMorphArrays = tmpMorphAttributes[ name ];

				for ( let k = 0; k < itemSize; k ++ ) {

					const getterFunc = getters[ k ];
					const setterFunc = setters[ k ];
					newArray[ setterFunc ]( nextIndex, attribute[ getterFunc ]( index ) );

					if ( morphAttributes ) {

						for ( let m = 0, ml = morphAttributes.length; m < ml; m ++ ) {

							newMorphArrays[ m ][ setterFunc ]( nextIndex, morphAttributes[ m ][ getterFunc ]( index ) );

						}

					}

				}

			}

			hashToIndex[ hash ] = nextIndex;
			newIndices.push( nextIndex );
			nextIndex ++;

		}

	}

	// generate result BufferGeometry
	const result = geometry.clone();
	for ( const name in geometry.attributes ) {

		const tmpAttribute = tmpAttributes[ name ];

		result.setAttribute( name, new tmpAttribute.constructor(
			tmpAttribute.array.slice( 0, nextIndex * tmpAttribute.itemSize ),
			tmpAttribute.itemSize,
			tmpAttribute.normalized,
		) );

		if ( ! ( name in tmpMorphAttributes ) ) continue;

		for ( let j = 0; j < tmpMorphAttributes[ name ].length; j ++ ) {

			const tmpMorphAttribute = tmpMorphAttributes[ name ][ j ];

			result.morphAttributes[ name ][ j ] = new tmpMorphAttribute.constructor(
				tmpMorphAttribute.array.slice( 0, nextIndex * tmpMorphAttribute.itemSize ),
				tmpMorphAttribute.itemSize,
				tmpMorphAttribute.normalized,
			);

		}

	}

	// indices

	result.setIndex( newIndices );

	return result;

}
function toCreasedNormals( geometry, creaseAngle = Math.PI / 3 /* 60 degrees */ ) {

	const creaseDot = Math.cos( creaseAngle );
	const hashMultiplier = ( 1 + 1e-10 ) * 1e2;

	// reusable vectors
	const verts = [ new Vector3(), new Vector3(), new Vector3() ];
	const tempVec1 = new Vector3();
	const tempVec2 = new Vector3();
	const tempNorm = new Vector3();
	const tempNorm2 = new Vector3();

	// hashes a vector
	function hashVertex( v ) {

		const x = ~ ~ ( v.x * hashMultiplier );
		const y = ~ ~ ( v.y * hashMultiplier );
		const z = ~ ~ ( v.z * hashMultiplier );
		return `${x},${y},${z}`;

	}

	// BufferGeometry.toNonIndexed() warns if the geometry is non-indexed
	// and returns the original geometry
	const resultGeometry = geometry.index ? geometry.toNonIndexed() : geometry;
	const posAttr = resultGeometry.attributes.position;
	const vertexMap = {};

	// find all the normals shared by commonly located vertices
	for ( let i = 0, l = posAttr.count / 3; i < l; i ++ ) {

		const i3 = 3 * i;
		const a = verts[ 0 ].fromBufferAttribute( posAttr, i3 + 0 );
		const b = verts[ 1 ].fromBufferAttribute( posAttr, i3 + 1 );
		const c = verts[ 2 ].fromBufferAttribute( posAttr, i3 + 2 );

		tempVec1.subVectors( c, b );
		tempVec2.subVectors( a, b );

		// add the normal to the map for all vertices
		const normal = new Vector3().crossVectors( tempVec1, tempVec2 ).normalize();
		for ( let n = 0; n < 3; n ++ ) {

			const vert = verts[ n ];
			const hash = hashVertex( vert );
			if ( ! ( hash in vertexMap ) ) {

				vertexMap[ hash ] = [];

			}

			vertexMap[ hash ].push( normal );

		}

	}

	// average normals from all vertices that share a common location if they are within the
	// provided crease threshold
	const normalArray = new Float32Array( posAttr.count * 3 );
	const normAttr = new BufferAttribute( normalArray, 3, false );
	for ( let i = 0, l = posAttr.count / 3; i < l; i ++ ) {

		// get the face normal for this vertex
		const i3 = 3 * i;
		const a = verts[ 0 ].fromBufferAttribute( posAttr, i3 + 0 );
		const b = verts[ 1 ].fromBufferAttribute( posAttr, i3 + 1 );
		const c = verts[ 2 ].fromBufferAttribute( posAttr, i3 + 2 );

		tempVec1.subVectors( c, b );
		tempVec2.subVectors( a, b );

		tempNorm.crossVectors( tempVec1, tempVec2 ).normalize();

		// average all normals that meet the threshold and set the normal value
		for ( let n = 0; n < 3; n ++ ) {

			const vert = verts[ n ];
			const hash = hashVertex( vert );
			const otherNormals = vertexMap[ hash ];
			tempNorm2.set( 0, 0, 0 );

			for ( let k = 0, lk = otherNormals.length; k < lk; k ++ ) {

				const otherNorm = otherNormals[ k ];
				if ( tempNorm.dot( otherNorm ) > creaseDot ) {

					tempNorm2.add( otherNorm );

				}

			}

			tempNorm2.normalize();
			normAttr.setXYZ( i3 + n, tempNorm2.x, tempNorm2.y, tempNorm2.z );

		}

	}

	resultGeometry.setAttribute( 'normal', normAttr );
	return resultGeometry;

}
// Polish railway signals: procedural geometry + materials. Units: metres, +Y up, +Z faces the train, origin at rail-side ground under the mast.

const PI = Math.PI, P = 0.35;                       // P = lamp pitch
const LOD = [
  { cyl: 40, small: 16, hood: 44, lens: 72, rod: 10, board: 40, bolts: true, bevel: true, ribs: 14 },
  { cyl: 14, small: 6, hood: 14, lens: 20, rod: 5, board: 12, bolts: false, bevel: false, ribs: 5 },
];

/* ---------- textures ---------- */
function rng(s) { return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; }
function fbm(N, base, oct, seed, sx = 1, sy = 1) {   // tileable value noise, 0..1
  const out = new Float32Array(N * N), r = rng(seed); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const fx = Math.max(1, Math.round(base * sx)) << o, fy = Math.max(1, Math.round(base * sy)) << o;
    if (fx > N || fy > N) break;
    const g = new Float32Array(fx * fy).map(() => r());
    for (let y = 0; y < N; y++) {
      const v = y / N * fy, y0 = v | 0, ty = v - y0, wy = ty * ty * (3 - 2 * ty), a = y0 * fx, b = ((y0 + 1) % fy) * fx;
      for (let x = 0; x < N; x++) {
        const u = x / N * fx, x0 = u | 0, tx = u - x0, wx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % fx;
        const p = g[a + x0] + (g[a + x1] - g[a + x0]) * wx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * wx;
        out[y * N + x] += amp * (p + (q - p) * wy);
      }
    }
    tot += amp; amp *= .55;
  }
  let lo = 9, hi = -9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
function tex(c, srgb, jpg = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (jpg) t.userData.mimeType = 'image/jpeg'; return t;
}
let F;                                               // shared noise fields
function weathered(N, o) {
  F ??= { N, big: fbm(N, 4, 7, 11), fine: fbm(N, 48, 4, 5), str: fbm(N, 30, 4, 77, 1, .07), blot: fbm(N, 9, 6, 31) };
  const c = cv(N), n = cv(N), r = cv(N), cx = c.getContext('2d'), nx = n.getContext('2d'), rx = r.getContext('2d');
  const C = cx.createImageData(N, N), M = nx.createImageData(N, N), R = rx.createImageData(N, N), H = new Float32Array(N * N);
  const A = rgb(o.color), D = rgb(o.dirt ?? 0x2a241d), r1 = rgb(0x43200f), r2 = rgb(0x8a4e27);
  for (let i = 0; i < N * N; i++) {
    const big = F.big[i], fine = F.fine[i], s = F.str[i], bl = F.blot[i], k = i * 4;
    const rust = ss(1 - o.rust, 1 - o.rust + .07, bl * .7 + fine * .15 + s * .15);
    const halo = ss(1 - o.rust - .14, 1 - o.rust + .02, bl * .7 + fine * .1 + s * .2) * .55 * (o.halo ?? 1);
    const dirt = ss(.45, .95, s * .65 + big * .35) * o.streak, sh = 1 + (big - .5) * o.vary + (fine - .5) * .1;
    for (let j = 0; j < 3; j++) {
      let v = A[j] * sh; v += (D[j] - v) * dirt; v += (r2[j] - v) * halo;
      const ru = r1[j] + (r2[j] - r1[j]) * fine; v += (ru * (.75 + big * .5) - v) * rust; C.data[k + j] = v;
    }
    C.data[k + 3] = M.data[k + 3] = R.data[k + 3] = 255;
    H[i] = fine * o.grain * .17 * (1 + rust * 4) + big * .25 - rust * .3;
    R.data[k] = 255; R.data[k + 1] = 255 * Math.min(1, o.rough + (big - .5) * .18 + dirt * .15 + (rust + halo * .5) * (.95 - o.rough)); R.data[k + 2] = 0;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, k = i * 4, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * 1.6, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * 1.6, l = 1 / Math.hypot(dx, dy, 1);
    M.data[k] = 127.5 - dx * l * 127.5; M.data[k + 1] = 127.5 + dy * l * 127.5; M.data[k + 2] = 127.5 + l * 127.5;
  }
  cx.putImageData(C, 0, 0); nx.putImageData(M, 0, 0); rx.putImageData(R, 0, 0);
  const rt = tex(r, false);
  return new THREE.MeshStandardMaterial({ map: tex(c, true), normalMap: tex(n, false), roughnessMap: rt, metalnessMap: rt, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(.7, .7) });
}
const LAMP = {
  red:    { glass: 0x32100d, e: [255, 8, 30],   c: [255, 150, 160] },
  orange: { glass: 0x40342a, e: [255, 70, 4],   c: [255, 196, 92] },
  green:  { glass: 0x24382c, e: [0, 205, 84],  c: [190, 255, 214] },
  white:  { glass: 0x6e675c, e: [255, 226, 180], c: [255, 255, 246] },
};
function lensMaps(col, N, soft) {
  const { glass, e, c: hot } = LAMP[col], G = rgb(soft ? 0x2c2d2f : glass), b = cv(N), m = cv(N), bx = b.getContext('2d'), mx = m.getContext('2d');
  const B = bx.createImageData(N, N), M = mx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1, r = Math.hypot(u, v), k = (y * N + x) * 4, a = Math.atan2(v, u);
    const ring = r < .24 ? .5 : (r - .24) / .76 * 8 % 1, edge = soft || r < .24 ? 0 : ss(.72, .98, ring) + ss(.14, 0, ring) * .6;
    const streak = Math.pow(.5 + .5 * Math.cos(a - .9), 6) * .5 + Math.pow(.5 + .5 * Math.cos(a + 2.4), 8) * .35;
    const g = .78 + .3 * (soft || r < .24 ? 1 : ring) - edge * .35 + .28 * ss(-.2, .9, v);
    for (let j = 0; j < 3; j++) B.data[k + j] = G[j] * g;
    const core = Math.exp(-r * r * 13), lit = Math.min(1, .3 + .42 * Math.exp(-r * r * 1.5) + edge * (.3 + streak) - (r > .97 ? .3 : 0));
    const h = Math.min(1, core * .85 + edge * streak * .7 * (1 - r * .5));
    for (let j = 0; j < 3; j++) M.data[k + j] = (e[j] * lit) * (1 - h) + hot[j] * h;
    B.data[k + 3] = M.data[k + 3] = 255;
  }
  bx.putImageData(B, 0, 0); mx.putImageData(M, 0, 0);
  return { map: tex(b, true), emissiveMap: tex(m, true) };
}
async function makeMaterials(size = 1024) {
  F = null;
  const W = o => weathered(size, { rust: .3, streak: .3, vary: .3, grain: 1, rough: .6, ...o });
  const M = {
    black_blue:  W({ color: 0x10151f, rust: .16, streak: .12, rough: .5, halo: .3 }),
    black_paint: W({ color: 0x191817, rust: .2, streak: .22, rough: .55, grain: 1.7, halo: .3, vary: .45 }),
    grey_board:  W({ color: 0x474a49, rust: .2, streak: .3, rough: .62, dirt: 0x332a24, halo: .5 }),
    brown_hood:  W({ color: 0x5a4034, rust: .36, streak: .4, rough: .75, dirt: 0x2f211b }),
    black_brown: W({ color: 0x2b211c, rust: .23, streak: .3, rough: .7, grain: 1.5, halo: .5 }),
    white_rust:  W({ color: 0xd6d3ca, rust: .32, streak: .5, rough: .5, dirt: 0x8d7f6c }),
    red_paint:   W({ color: 0xa81f1b, rust: .24, streak: .3, rough: .5, dirt: 0x5a2019, halo: .3 }),
    grey_paint:  W({ color: 0x8e979c, rust: .27, streak: .35, rough: .5, dirt: 0x5b5048 }),
    galvanised:  W({ color: 0x9aa0a2, rust: .2, streak: .2, rough: .42, grain: .5 }),
    rusty_steel: W({ color: 0x4c3324, rust: .5, streak: .5, rough: .85, grain: 1.8 }),
    concrete:    W({ color: 0x9b978d, rust: 0, streak: .35, rough: .92, grain: 2.4, dirt: 0x5c574d }),
    interior:    new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .95 }),
  };
  M.galvanised.metalness = 0; M._lens = {};
  for (const c in LAMP) M._lens[c] = lensMaps(c, 512);
  for (const c of ['green', 'orange']) M._lens['soft_' + c] = lensMaps(c, 128, true);
  for (const k in M) if (M[k].isMaterial) M[k].name = k;
  return M;
}
const EMIT = { red: 1.9, orange: 1.7, green: 1.5, white: 1.6 };
function lensMat(M, col, name, soft = '') {
  const m = new THREE.MeshPhysicalMaterial({ ...M._lens[soft + col], emissive: 0xffffff, emissiveIntensity: 0, roughness: .16, metalness: 0, clearcoat: 1, clearcoatRoughness: .04 });
  m.name = name; m.userData.lit = EMIT[col]; return m;
}

/* ---------- geometry helpers ---------- */
const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function norm(g) {                                    // non-indexed, position+normal only
  if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.clearGroups?.(); return g;
}
function boxUV(g, s = 1) {                             // 1 texture tile = 1 m, dominant-axis projection per triangle
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V(), b = V(), c = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a)), x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((q, j) => { const [u, v] = y > x && y > z ? [q.x, q.z] : x > z ? [q.z + .37, q.y] : [q.x, q.y]; uv[(i + j) * 2] = u * s; uv[(i + j) * 2 + 1] = v * s; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function planarUV(g, x0, y0, w, h) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - x0) / w; uv[i * 2 + 1] = (p.getY(i) - y0) / h; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function rbox(q, w, h, d, r = .012) {                 // box with rounded vertical+horizontal front outline
  if (!q.bevel) return box(w, h, d);
  const b = Math.min(r * .6, d * .3), s = rrect(w - 2 * b, h - 2 * b, r), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -d / 2 + b); return toCreasedNormals(g, .6);
}
function rrect(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -PI / 2, 0).lineTo(x, y - r).absarc(x - r, y - r, r, 0, PI / 2).lineTo(-x + r, y).absarc(-x + r, y - r, r, PI / 2, PI).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, PI, 1.5 * PI); return s;
}
const cyl = (q, r, h, r2 = r, seg = q.cyl) => new THREE.CylinderGeometry(r2, r, h, seg);
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
function rod(q, pts, r, bend = .03) {                 // bent round bar
  const path = new THREE.CurvePath();
  let prev = V(...pts[0]);
  for (let i = 1; i < pts.length; i++) {
    const p = V(...pts[i]);
    if (i < pts.length - 1) {
      const n = V(...pts[i + 1]), a = p.clone().add(prev.clone().sub(p).setLength(Math.min(bend, prev.distanceTo(p) * .45))), b = p.clone().add(n.clone().sub(p).setLength(Math.min(bend, n.distanceTo(p) * .45)));
      path.add(new THREE.LineCurve3(prev, a)); path.add(new THREE.QuadraticBezierCurve3(a, p, b)); prev = b;
    } else path.add(new THREE.LineCurve3(prev, p));
  }
  return tubeCurve(path, q === LOD[0] ? pts.length * 14 : pts.length * 4, r, q.rod);
}
function tubeCurve(path, n, r, seg) {
  const g = new THREE.TubeGeometry(path, n, r, seg, false), out = [g];
  for (const e of [0, 1]) { const p = path.getPointAt(e), t = path.getTangentAt(e).multiplyScalar(e ? 1 : -1), c = new THREE.CircleGeometry(r, seg); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), t)); c.translate(p.x, p.y, p.z); out.push(c); }
  return mergeGeometries(out.map(norm));
}
function channel(pts, w, d) {                          // flat cable duct: rectangular section swept in an XY-ish path with mitred corners
  const P3 = pts.map(p => V(...p)), rings = P3.map((p, i) => {
    const a = i ? p.clone().sub(P3[i - 1]).normalize() : null, b = i < P3.length - 1 ? P3[i + 1].clone().sub(p).normalize() : null;
    const t = a && b ? a.clone().add(b).normalize() : (a || b), s = V(t.y, -t.x, 0).normalize(), k = a && b ? 1 / Math.max(.4, t.dot(a)) : 1;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => p.clone().addScaledVector(s, u * w / 2 * k).add(V(0, 0, v * d / 2)));
  });
  const v = [], quad = (a, b, c, e) => [a, b, c, a, c, e].forEach(p => v.push(p.x, p.y, p.z));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]); }
  const f = rings[0], l = rings.at(-1); quad(f[3], f[2], f[1], f[0]); quad(l[0], l[1], l[2], l[3]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  // guarantee outward winding
  g.computeVertexNormals(); const c = rings[0].reduce((s, p) => s.add(p), V()).multiplyScalar(.25), n = V().fromBufferAttribute(g.attributes.normal, 0), p0 = V().fromBufferAttribute(g.attributes.position, 0);
  if (n.dot(p0.sub(c)) < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) [a[i + 3 + j], a[i + 6 + j]] = [a[i + 6 + j], a[i + 3 + j]]; g.computeVertexNormals(); }
  return g;
}
class Bag {                                            // collects static geometry per material
  constructor(q) { this.q = q; this.b = {}; }
  add(mat, g, m) { g = norm(g); if (m) g.applyMatrix4(m); (this.b[mat] ??= []).push(g); return this; }
  dome(mat, x, y, z, r = .009) {                       // rivet / dome-head bolt facing +Z
    if (!this.q.bolts) return this;
    return this.add(mat, lathe([[r * 1.35, 0], [r * 1.35, r * .18], [r, r * .2], [r * .85, r * .6], [r * .45, r * .88], [0, r * .95]], 12), T(x, y, z, PI / 2));
  }
  hex(mat, m, r = .011, h = .009) {                    // washer + nut + thread, axis = local +Y
    if (!this.q.bolts) return this;
    const g = mergeGeometries([[cyl(this.q, r * 1.5, .003, r * 1.5, 14), .0015], [cyl(this.q, r, h, r, 6), .003 + h / 2], [cyl(this.q, r * .55, .008, r * .5, 8), .006 + h]].map(([g, y]) => { g = norm(g.toNonIndexed()); g.computeVertexNormals(); return g.translate(0, y, 0); }));
    return this.add(mat, g, m);
  }
  meshes(M, name) {
    const grp = new THREE.Group(); grp.name = name;
    for (const k in this.b) {
      let g = mergeGeometries(this.b[k]); boxUV(g); g = mergeVertices(g, 1e-4);
      const me = new THREE.Mesh(g, M[k]); me.name = name + '_' + k; me.castShadow = me.receiveShadow = true; grp.add(me);
    }
    return grp;
  }
}

/* ---------- signal parts ---------- */
const R = .1;                                          // clear lens radius (200 mm)
function lensGeo(q) {
  const pts = [], n = 8, dome = r => .02 * (1 - (r / R) ** 2);
  if (q.bolts) {
    for (let i = 0; i <= 5; i++) { const r = R * .24 * i / 5; pts.push([r, dome(r) + .007 * (1 - (i / 5) ** 2)]); }
    for (let i = 0; i < n; i++) { const a = R * (.24 + .76 * i / n), b = R * (.24 + .76 * (i + 1) / n); pts.push([a + .0004, dome(a) - .0035], [a + .0011, dome(a) + .0036], [(a + b) / 2, dome((a + b) / 2) + .0024], [b - .0004, dome(b)]); }
  } else for (let i = 0; i <= 3; i++) pts.push([R * i / 3, dome(R * i / 3)]);
  let g = lathe(pts.reverse(), q.lens); g = toCreasedNormals(g, .45); g = norm(g).applyMatrix4(T(0, 0, 0, PI / 2));
  return mergeVertices(planarUV(g, -R, -R, 2 * R, 2 * R), 1e-5);
}
// closed sheet-metal hood: a = angle from top, spans [-a1,a1]; depth/flare are functions of a
function hoodGeo(q, { r = .122, a0 = -1.6, a1 = 1.6, depth, flare = () => 0, lift = () => 0, t = .0025 }) {
  const n = q.hood, m = q.bolts ? 8 : 2, S = [[], []];
  for (const s of [0, 1]) for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n, d = depth(a); S[s][i] = [];
    for (let j = 0; j <= m; j++) { const k = j / m, rr = r + (s ? t : 0) + flare(a) * k * k; S[s][i][j] = V(Math.sin(a) * rr, Math.cos(a) * rr + lift(a) * k * k, d * k); }
  }
  const mk = (grid, flip) => { const v = []; for (let i = 0; i < grid.length - 1; i++) for (let j = 0; j < grid[0].length - 1; j++) { const A = grid[i][j], B = grid[i + 1][j], C = grid[i + 1][j + 1], D = grid[i][j + 1]; (flip ? [A, B, C, A, C, D] : [A, C, B, A, D, C]).forEach(p => v.push(p.x, p.y, p.z)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return toCreasedNormals(g, 1); };
  const front = S[0].map((r0, i) => [r0[m], S[1][i][m]]), e0 = [S[0][0], S[1][0]], e1 = [S[0][n], S[1][n]];
  return { inner: mk(S[0], true), outer: mergeGeometries([mk(S[1], false), mk(front, true), mk(e0, false), mk(e1, true)]) };
}
const bell = (a, w) => Math.exp(-(a * a) / (w * w));
// Hood length L is what a train driver sees most from the side. PKP asks for about 480 mm on tall signals.
const HOODS = {
  // deep black cowl (M1/2)
  cowl:  { a0: -2.2, a1: 2.2, r: .124, depth: a => .05 + .39 * ss(2.35, .35, Math.abs(a)) },
  // long tube cut diagonally (C101)
  tube:  { a0: -2.05, a1: 2.05, r: .125, depth: a => .05 + .43 * ss(2.2, .4, Math.abs(a)) },
  // pressed brow with drooping, flared ends (234G)
  brow:  { a0: -1.75, a1: 1.75, r: .124, depth: a => .04 + .38 * ss(1.85, .5, Math.abs(a)), flare: a => .03 * ss(.7, 1.35, Math.abs(a)), lift: a => -.018 * bell(a, .6) },
  // lower, wider brow (027)
  brow2: { a0: -1.7, a1: 1.7, r: .126, depth: a => .04 + .39 * ss(1.8, .6, Math.abs(a)), flare: a => .042 * ss(.6, 1.3, Math.abs(a)), lift: a => -.05 * bell(a, .8) },
  // wing-shaped brow with one longer, hanging side (C1/2m)
  wing:  { a0: -1.85, a1: 1.6, r: .122, depth: a => .035 + .335 * ss(a < 0 ? 2 : 1.75, .7, Math.abs(a)), flare: a => (a < 0 ? .062 : .036) * ss(.55, 1.25, Math.abs(a)), lift: a => -.026 * bell(a + .1, .7) },
};
function stadium(w, n, top, bot) {                     // outline of a section; lamps at 0,-P,...; y range [bot,top]
  const r = w / 2, yT = 0, yB = -(n - 1) * P, s = new THREE.Shape();
  const roundT = top === null, roundB = bot === null;
  if (roundB) { s.moveTo(r, yB); } else s.moveTo(r, bot);
  if (roundT) s.lineTo(r, yT).absarc(0, yT, r, 0, PI); else s.lineTo(r, top).lineTo(-r, top);
  if (roundB) s.lineTo(-r, yB).absarc(0, yB, r, PI, 2 * PI); else s.lineTo(-r, bot).lineTo(r, bot);
  return s;
}
function head(bag, root, M, o) {
  const { q } = bag, { lamps, w = .58, board, hoodMat = board, hood, seams = true, bolts, name = 'lamp', x, y, z = .16, ring = 'black_paint' } = o, n = lamps.length;
  const at = (dx, dy, dz) => T(x + dx, y + dy, z + dz);
  // backboard: one steel panel per chamber, slightly staggered at the joints
  const secs = seams ? lamps.map((_, i) => [i ? -(i - .5) * P - .0012 : null, i < n - 1 ? -(i + .5) * P + .0012 : null, i]) : [[null, null, -1]];
  for (const [t, b, i] of secs) {
    const s = stadium(w, n, t, b);
    for (let k = 0; k < n; k++) if (i < 0 || k === i) { const h = new THREE.Path(); h.absarc(0, -k * P, .112, 0, 2 * PI, true); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: q.bevel, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 1, curveSegments: q.board });
    bag.add(board, toCreasedNormals(g, .5), at(i > 0 ? (i % 2 ? .0015 : -.001) : 0, 0, i > 0 ? (i % 2) * .0012 : 0));
  }
  // folded rim behind the board
  { const s = stadium(w - .002, n, null, null), h = new THREE.Path(stadium(w - .012, n, null, null).getPoints(q.board)); s.holes.push(h); bag.add(board, toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: .026, bevelEnabled: false, curveSegments: q.board }), .5), at(0, 0, -.026)); }
  if (seams) for (let i = 0; i < n - 1; i++) bag.add('rusty_steel', box(w - .03, .03, .003), at(0, -(i + .5) * P, -.0035));
  // fasteners
  if (bolts === 'seam') for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if (i) bag.dome(ring, x + s * .1, y - (i - .5) * P - .03, z + .005, .008); bag.dome(ring, x + s * .1, y - (i + .5) * P + (i < n - 1 ? .05 : .03), z + .005, .01); }
  if (bolts === 'columns') for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (const d of [.135, 0, -.135]) bag.dome('rusty_steel', x + s * .157, y - i * P + d, z + .005, .0085);
  if (bolts === 'disc') for (const a of [.7, 2.44, 3.84, 5.58, 4.71]) bag.dome('rusty_steel', x + Math.cos(a) * .2, y + Math.sin(a) * .2, z + .005, .0085);
  const L = lensGeo(q), H = {};
  lamps.forEach((c, i) => {
    const Y = -i * P, noHood = o.bare?.includes(i);
    // bezel with rubber gasket, dark chamber behind it
    bag.add(ring, toCreasedNormals(lathe([[.099, -.012], [.099, .004], [.104, .012], [.113, .013], [.119, .008], [.12, .004]].reverse(), q.lens), .7), at(0, Y, 0).multiply(T(0, 0, 0, PI / 2)));
    if (q.bolts) for (let k = 0; k < 3; k++) { const a = -PI / 2 + (k - 1) * .75; bag.add(ring, box(.022, .012, .008), at(Math.cos(a) * .113, Y + Math.sin(a) * .113, .012).multiply(T(0, 0, 0, 0, 0, a + PI / 2))); }
    bag.add('interior', new THREE.CircleGeometry(.112, q.small), at(0, Y, -.02));
    if (!noHood) {
      const g = H.g ??= hoodGeo(q, HOODS[hood]);
      bag.add(hoodMat, g.outer.clone(), at(0, Y, .004)); bag.add('interior', g.inner.clone(), at(0, Y, .004));
      const A = HOODS[hood], rr = (A.r ?? .122) + .014;
      if (q.bolts) for (const a of [A.a0 + .25, 0, A.a1 - .25]) { bag.add(hoodMat, box(.045, .03, .003), at(Math.sin(a) * rr, Y + Math.cos(a) * rr, .0065).multiply(T(0, 0, 0, 0, 0, -a))); bag.dome(hoodMat, x + Math.sin(a) * (rr + .004), y + Y + Math.cos(a) * (rr + .004), z + .008, .006); }
    }
    const m = new THREE.Mesh(L, lensMat(M, c, `${name}_${i + 1}_${c}`)); m.name = `${name}_${i + 1}_${c}`; m.position.set(x, y + Y, z - .004); m.userData = { role: 'lamp', color: c, index: i + 1 }; root.add(m);
  });
  // Ericsson-type body: deep cast chambers bolted flange to flange, big rectangular inspection doors
  const D = .35, W2 = .36, zb = -.026 - D;             // body depth and width, z of the rear face
  for (let i = 0; i < n; i++) {
    const Y = -i * P;
    bag.add(board, rbox(q, W2, P - .02, D, .045), at(0, Y, -.026 - D / 2));
    bag.add(board, rbox(q, .315, .285, .02, .03), at(0, Y, zb - .009));             // door rim
    bag.add(board, rbox(q, .28, .25, .026, .022), at(0, Y, zb - .022));             // door leaf
    for (const e of [1, -1]) bag.add(board, rbox(q, W2 + .03, .014, D - .03, .006), at(0, Y + e * (P / 2 - .0075), -.026 - D / 2)); // joint flanges
    if (!q.bolts) continue;
    bag.add('interior', box(.29, .26, .003), at(0, Y, zb - .0195));                  // gasket line
    for (const e of [1, -1]) {                                                        // hinges with pins
      bag.add(board, box(.06, .036, .01), at(-.135, Y + e * .085, zb - .036)); bag.add('rusty_steel', cyl(q, .0095, .06, .0095, 12), at(-.163, Y + e * .085, zb - .026));
    }
    bag.add('galvanised', cyl(q, .017, .022, .014, 18), at(.115, Y, zb - .044).multiply(T(0, 0, 0, PI / 2)));   // latch boss + lever
    bag.add('galvanised', rbox(q, .018, .085, .01, .006), at(.115, Y - .03, zb - .058)); bag.add('galvanised', new THREE.TorusGeometry(.014, .003, 8, 18), at(.15, Y - .05, zb - .036));
    for (const s of [-1, 1]) {
      bag.add(board, box(.01, .2, .16), at(s * (W2 / 2 + .003), Y, -.2));             // cast side ribs
      if (i < n - 1) for (const d of [-.08, -.2, -.32]) bag.hex('rusty_steel', at(s * (W2 / 2 + .005), Y - P / 2 + .014, d), .0085, .008);
    }
    bag.add(board, cyl(q, .02, .05, .024, 18), at(W2 / 2 + .02, Y + .09, -.29).multiply(T(0, 0, 0, 0, 0, -PI / 2))); // sighting port
    bag.add('interior', new THREE.CircleGeometry(.014, 16), at(W2 / 2 + .0455, Y + .09, -.29).multiply(T(0, 0, 0, 0, PI / 2)));
  }
  // vent cowl on the roof
  bag.add(board, toCreasedNormals(lathe([[0, .062], [.03, .058], [.056, .042], [.06, .03], [.034, .028], [.034, 0]].reverse(), q.cyl), .6), at(0, P / 2 - .002, -.026 - D / 2));
}
function plateTex(o) {
  const N = 512, W = N, H = Math.round(N * o.h / o.w), c = cv(W, H), x = c.getContext('2d'), r = rng(o.seed ?? 3);
  x.fillStyle = o.bg ?? '#eceae3'; x.fillRect(0, 0, W, H);
  o.draw(x, W, H);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${90 + r() * 60},${70 + r() * 40},${40},${r() * .09})`; x.fillRect(r() * W, r() * H, 1 + r() * 2, 4 + r() * 60); }
  const chip = (X, Y, R) => { for (let k = 0; k < 16; k++) { const a = r() * 6.3, d = r() * R; x.fillStyle = ['#4a2010', '#6b3216', '#8a4a22', '#2c150c'][k % 4]; x.beginPath(); x.ellipse(X + Math.cos(a) * d, Y + Math.sin(a) * d, 1 + r() * R * .35, 1 + r() * R * .3, a, 0, 7); x.fill(); } const g = x.createRadialGradient(X, Y, 0, X, Y, R * 2.6); g.addColorStop(0, 'rgba(150,85,35,.55)'); g.addColorStop(1, 'rgba(150,85,35,0)'); x.fillStyle = g; x.fillRect(X - 3 * R, Y - 3 * R, 6 * R, 6 * R); };
  for (const [u, v] of [[.07, .08], [.93, .08], [.07, .92], [.93, .92]]) chip(u * W, v * H, 5 + r() * 12 * (o.wear ?? 1));
  for (let i = 0; i < 7 * (o.wear ?? 1); i++) { const e = r() < .5; chip(e ? r() * W : (r() < .5 ? 3 : W - 3), e ? (r() < .5 ? 3 : H - 3) : r() * H, 2 + r() * 6); }
  return tex(c, true);
}
function sign(root, bag, name, o) {                    // flat enamel plate; front face carries the artwork
  const { q } = bag, s = rrect(o.w, o.h, o.r ?? .008), g = norm(new THREE.ShapeGeometry(s, 4)); planarUV(g, -o.w / 2, -o.h / 2, o.w, o.h);
  const m = new THREE.MeshPhysicalMaterial({ map: plateTex(o), roughness: .38, clearcoat: .5, clearcoatRoughness: .25 }); m.name = name;
  const me = new THREE.Mesh(g, m); me.name = name; me.position.set(o.x, o.y, o.z + .0022); me.receiveShadow = true; root.add(me);
  bag.add(o.edge ?? 'white_rust', new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false, curveSegments: 4 }), T(o.x, o.y, o.z - .002));
  for (const u of [-1, 1]) for (const v of [-1, 1]) bag.dome('rusty_steel', o.x + u * (o.w / 2 - .017), o.y + v * (o.h / 2 - .017), o.z + .002, .006);
}
const FONT = '"Barlow Semi Condensed","DIN Condensed","Arial Narrow",sans-serif', FONTC = '"Barlow Condensed","DIN Condensed","Arial Narrow",sans-serif';
function txt(x, s, X, Y, px, wt = 600, f = FONT, align = 'center') { x.fillStyle = '#121212'; x.font = `${wt} ${px}px ${f}`; x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillText(s, X, Y, x.canvas.width * .86); }

function handles(bag, x, y, w, mat, h = .2) {          // bent guard rods either side of the plate + plate frame
  const { q } = bag;
  for (const s of [-1, 1]) {
    bag.add(mat, rod(q, [[x + s * w * .42, y + .1, .13], [x + s * w * .42, y - h, .13], [x + s * .13, y - h, .13]], .0065));
    bag.add('white_rust', box(.02, .27, .006), T(x + s * .132, y - .1, .135));
    if (q.bolts) for (const d of [.02, -.06, -h]) bag.hex('rusty_steel', T(x + s * .132, y + d, .138, PI / 2), .007, .006);
  }
  bag.add('rusty_steel', box(.3, .025, .008), T(x, y - .235, .11)); 
}
// U-bolt clamp round a vertical post
function uclamp(bag, x, y, r, mat, plate = 'rusty_steel', dir = 1) {
  const { q } = bag;
  bag.add(mat, new THREE.TorusGeometry(r + .007, .0075, q.rod, q.small * 2), T(x, y, 0, PI / 2));
  for (const s of [-1, 1]) { bag.add(mat, cyl(q, .007, .07, .007, q.rod), T(x + s * (r + .02), y, .035 * dir, PI / 2)); bag.hex(plate, T(x + s * (r + .02), y, .062 * dir, dir * PI / 2), .01); }
  bag.add(plate, box(2 * r + .08, .03, .008), T(x, y, (r + .012) * dir));
}
function collar(bag, x, y, r, mat, h = .045) {         // two-half pipe collar with bolted ears
  const { q } = bag; bag.add(mat, lathe([[r, -h / 2], [r + .007, -h / 2], [r + .007, h / 2], [r, h / 2]], q.cyl), T(x, y, 0));
  for (const s of [-1, 1]) { for (const d of [-1, 1]) bag.add(mat, box(.04, h, .006), T(x + s * (r + .024), y, d * .006)); bag.hex(mat, T(x + s * (r + .028), y, .009, PI / 2), .009); }
}
// broad cast base the Ericsson head stands on
function base(bag, x, yl, top, mat, clamp) {
  const { q } = bag, y1 = yl - .172, h = Math.max(.05, y1 - top), b = .04;
  bag.add(mat, rbox(q, .33, b, .3, .02), T(x, y1 - b / 2, -.03));
  bag.add(mat, rbox(q, .25, h, .23, .03), T(x, y1 - h / 2, -.02));
  for (const s of [-1, 1]) for (const d of [-.13, .07]) bag.hex(clamp, T(x + s * .145, y1 - b, d, PI), .01, .01);
}
// head support: flange, stub, elbow, horizontal arm, post clamps
function arm(bag, o) {
  const { q } = bag, { hx, y, top, r = .066, mat, stub = mat, px = 0, pr, style = 'pipe', clamp = 'rusty_steel' } = o, dir = Math.sign(px - hx), L = Math.abs(px - hx);
  bag.add(stub, toCreasedNormals(lathe([[.0, top], [.105, top], [.105, top - .018], [r + .012, top - .02], [r + .008, top - .06], [r + .012, top - .062], [r + .012, top - .095], [r, top - .1], [r, y]].reverse(), q.cyl), .5), T(hx, 0, 0));
  if (q.bolts) for (let k = 0; k < 6; k++) { const a = k * PI / 3 + .3; bag.hex(clamp, T(hx + Math.cos(a) * .09, top - .018, Math.sin(a) * .09, PI), .009); }
  for (const s of [-1, 1]) { bag.hex(clamp, T(hx + s * (r + .01), top - .078, .02, 0, 0, -s * PI / 2), .01, .012); }
  base(bag, hx, o.yl, top, stub, clamp);
  if (style === 'taper') {                             // welded box arm widening to the post (027)
    const sh = new THREE.Shape(); sh.moveTo(0, -.075).lineTo(L - pr - .02, -.15).lineTo(L - pr - .02, .13).lineTo(0, .07).closePath();
    bag.add(mat, toCreasedNormals(new THREE.ExtrudeGeometry(sh, { depth: .11, bevelEnabled: q.bevel, bevelThickness: .004, bevelSize: .004, bevelSegments: 2 }), .5), dir > 0 ? T(hx, y, -.055) : T(hx, y, .055, 0, PI));
    bag.add(mat, lathe([[0, -.085], [r + .004, -.085], [r + .01, -.075], [r + .01, .085], [0, .085]], q.cyl), T(hx, y, 0));
    bag.add(mat, box(.014, .33, .15), T(px - dir * (pr + .012), y - .01, 0));
    for (const d of [.12, -.13]) { uclampX(bag, px, y + d, pr, clamp, dir); }
    return;
  }
  // elbow ball + horizontal pipe with welded end cap
  bag.add(mat, new THREE.SphereGeometry(r * 1.04, q.cyl, q.small), T(hx, y, 0));
  bag.add(mat, toCreasedNormals(lathe([[0, 0], [r * .8, 0], [r, .008], [r, .03], [r + .005, .034], [r + .005, .042], [r, .046], [r * .94, L - pr + .1]].map(p => p), q.cyl), .5), T(hx - dir * .1, y, 0, 0, 0, -dir * PI / 2));
  // saddle at the post with triangular gussets
  const pl = new THREE.Shape(); pl.moveTo(-.02, .15).lineTo(.05, .15).lineTo(.05, -.15).lineTo(-.02, -.15).lineTo(-.24, -.05).lineTo(-.24, .05).closePath();
  for (const s of [-1, 1]) bag.add(mat, new THREE.ExtrudeGeometry(pl, { depth: .007, bevelEnabled: false }), T(px - dir * pr, y, s * (r + .004) - .0035, 0, dir > 0 ? 0 : PI, 0));
  bag.add(mat, box(.012, .3, .15), T(px - dir * (pr + .008), y, 0));
  for (const d of [.115, -.115]) uclampX(bag, px, y + d, pr, clamp, dir);
}
function uclampX(bag, x, y, r, mat, dir) {              // U-bolt whose legs run along X through the arm plate
  const { q } = bag; const pts = []; for (let i = 0; i <= 16; i++) { const a = -PI / 2 + PI * i / 16; pts.push(V(x + dir * Math.cos(a) * (r + .008), y, Math.sin(a) * (r + .008))); }
  const c = new THREE.CatmullRomCurve3([V(x - dir * (r + .045), y, -(r + .008)), V(x - dir * r * .5, y, -(r + .008)), ...pts, V(x - dir * r * .5, y, r + .008), V(x - dir * (r + .045), y, r + .008)]);
  bag.add(mat, tubeCurve(c, q.bolts ? 48 : 14, .0085, q.rod));
  for (const s of [-1, 1]) bag.hex(mat, T(x - dir * (r + .018), y, s * (r + .008), 0, 0, dir * PI / 2), .012, .011);
}
function post(bag, o) {                                // bands: [[yFrom,yTo,mat],...], base plate, anchor bolts, footing
  const { q } = bag, { r, bands, cap = 'flat', capMat, x = 0 } = o, top = bands.at(-1)[1], base = o.baseMat ?? bands[0][2];
  for (const [a, b, m] of bands) bag.add(m, new THREE.CylinderGeometry(r, r, b - a, q.cyl, q.bolts ? 1 : 1, true), T(x, (a + b) / 2, 0));
  const cm = capMat ?? bands.at(-1)[2];
  if (cap === 'flat') bag.add(cm, toCreasedNormals(lathe([[0, .012], [r + .004, .008], [r + .008, 0], [r + .008, -.045], [r, -.047]].reverse(), q.cyl), .5), T(x, top, 0));
  if (cap === 'oct') bag.add(cm, toCreasedNormals(lathe([[0, .05], [.02, .048], [r + .012, .012], [r + .012, -.03], [r, -.032]].reverse(), 8), .3), T(x, top, 0));
  if (cap === 'rusted') bag.add('rusty_steel', lathe([[r + .0008, -.02], [r + .0008, .001], [r - .006, .002], [r - .006, -.1], [0, -.1]], q.cyl), T(x, top, 0));
  bag.add(base, rbox(q, .34, .34, .02, .02), T(x, .11, 0, -PI / 2));
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4, g = new THREE.Shape(); g.moveTo(0, 0).lineTo(.1, 0).lineTo(.1, .02).lineTo(.012, .17).lineTo(0, .17).closePath(); bag.add(base, new THREE.ExtrudeGeometry(g, { depth: .01, bevelEnabled: false }), T(x, .12, 0, 0, a).multiply(T(r - .004, 0, -.005))); bag.hex('rusty_steel', T(x + (k & 1 ? 1 : -1) * .13, .12, (k & 2 ? 1 : -1) * .13), .017, .016); }
  bag.add('concrete', rbox(q, .56, .56, .3, .03), T(x, -.05, 0, -PI / 2));
}

/* ---------- the five signals ---------- */
const Y0 = 5.6;
const SPECS = {
  M12m: {
    label: 'M 1/2 m', type: '5-lamp home/exit semaphore with light bars', photo: 'S9',
    build(root, bag, M) {
      const lamps = ['green', 'orange', 'red', 'orange', 'white'], hx = -.41, y5 = Y0 - 4 * P;
      head(bag, root, M, { lamps, x: hx, y: Y0, board: 'black_blue', hood: 'cowl', bolts: 'seam', ring: 'black_blue' });
      sign(root, bag, 'plate_M12m', { x: hx, y: y5 - .36, z: .19, w: .21, h: .3, seed: 5, wear: .35, draw(x, W, H) { txt(x, 'M', W * .29, H * .4, H * .36, 500, FONT); txt(x, '1/2', W * .72, H * .26, H * .2, 500, FONT); x.fillRect(0, H * .495, W, 5); txt(x, 'm', W * .53, H * .87, H * .36, 600, FONT); } });
      handles(bag, hx, y5 - .28, .58, 'galvanised', .24);
      arm(bag, { hx, y: y5 - .68, top: y5 - .29, yl: y5, mat: 'white_rust', pr: .068, clamp: 'galvanised' });
      post(bag, { r: .068, cap: 'flat', bands: bands(y5 - 1.05, Y0 + .13, 'galvanised') });
      collar(bag, 0, Y0 + .035, .068, 'galvanised');
      bag.add('black_paint', channel([[hx - .25, y5 + .32, .1], [hx - .25, y5 - .3, .1], [hx - .2, y5 - .42, .1], [-.02, y5 - 1.18, .1], [-.02, .1, .1]], .05, .035));
      lightBar(bag, root, M, .085, y5 - .66, .11);
    },
    aspects: { S1: ['3'], S2: ['1'], S3: ['1f'], S4: ['2f'], S5: ['2'], S6: ['1', '4', 'G'], S7: ['1f', '4', 'G'], S8: ['2f', '4', 'G'], S9: ['2', '4', 'G'], S10: ['1', '4'], S10a: ['1', '4', 'O'], S11: ['1f', '4'], S11a: ['1f', '4', 'O'], S12: ['2f', '4'], S12a: ['2f', '4', 'O'], S13: ['2', '4'], S13a: ['2', '4', 'O'], Ms2: ['5'], Sz: ['5f'], Off: [] },
  },
  234: {
    label: '234G', type: '3-lamp automatic block signal with W 20 and W 18', photo: 'S5',
    build(root, bag, M) {
      const hx = -.405, y0 = 5.2, y3 = y0 - 2 * P;
      head(bag, root, M, { lamps: ['green', 'red', 'orange'], x: hx, y: y0, board: 'black_paint', hood: 'brow', bolts: 'seam' });
      sign(root, bag, 'plate_234G', { x: hx, y: y3 - .318, z: .19, w: .235, h: .165, seed: 8, wear: 1.2, bg: '#e6e2d4', draw(x, W, H) { txt(x, '234G', W / 2, H * .83, H * .92, 600, FONTC); } });
      handles(bag, hx, y3 - .3, .56, 'black_paint', .15);
      arm(bag, { hx, y: y3 - .655, top: y3 - .33, yl: y3, r: .07, mat: 'grey_paint', stub: 'white_rust', pr: .06, clamp: 'grey_paint' });
      post(bag, { r: .06, cap: 'oct', bands: [[.12, y3 - 1.02, 'white_rust'], [y3 - 1.02, y3 - .42, 'grey_paint']] });
      collar(bag, 0, y3 - .53, .06, 'grey_paint', .03); collar(bag, 0, y3 - .755, .06, 'grey_paint', .03);
      w20(bag, root, M, .03, y3 - .98, .125);
      sign(root, bag, 'sign_W18', { x: .025, y: y3 - 1.6, z: .1, w: .48, h: .48, r: .006, edge: 'black_paint', bg: '#101010', seed: 12, wear: .5, draw(x, W, H) { x.fillStyle = '#e9e3cf'; x.fillRect(W * .075, H * .075, W * .85, H * .85); const d = (r, c) => { x.fillStyle = c; x.beginPath(); x.arc(W / 2, H / 2, r * W, 0, 7); x.fill(); }; d(.335, '#121212'); d(.262, '#e9e3cf'); d(.185, '#121212'); } });
      for (const s of [-1, 1]) bag.add('rusty_steel', box(.3, .035, .006), T(0, y3 - 1.6 + s * .14, .083)), uclamp(bag, 0, y3 - 1.6 + s * .14, .06, 'galvanised');
      collar(bag, 0, y3 - 1.88, .06, 'white_rust', .04);
      bag.add('black_paint', channel([[hx - .25, y3 + .1, .1], [hx - .25, y3 - .4, .1], [hx - .2, y3 - .51, .09], [-.11, y3 - 1.38, .02], [-.085, y3 - 1.52, .02], [-.085, .1, .02]], .055, .035));
    },
    aspects: { S1: ['2'], S2: ['1'], S3: ['1f'], S4: ['3f', 'W20'], S5: ['3', 'W20'], Off: [] },
  },
  '027': {
    label: '027', type: '2-lamp automatic block signal', photo: 'S1',
    build(root, bag, M) {
      const hx = -.475, y0 = 5, y2 = y0 - P;
      head(bag, root, M, { lamps: ['red', 'green'], w: .64, x: hx, y: y0, board: 'black_brown', hood: 'brow2', bolts: 'seam' });
      sign(root, bag, 'plate_027', { x: hx, y: y2 - .335, z: .19, w: .25, h: .17, seed: 21, wear: 1.8, bg: '#e4e2dc', draw(x, W, H) { txt(x, '027', W / 2, H * .82, H * .9, 700, FONTC); } });
      handles(bag, hx, y2 - .31, .7, 'black_brown', .17);
      bag.add('black_brown', lathe([[0, 0], [.135, 0], [.135, .13], [0, .13]], bag.q.cyl), T(hx, y2 - .43, 0));
      arm(bag, { hx, y: y2 - .71, top: y2 - .43, yl: y2, r: .075, mat: 'black_brown', pr: .06, style: 'taper' });
      post(bag, { r: .06, cap: 'rusted', bands: [[.12, y2 - .48, 'white_rust']] });
      bag.add('black_brown', channel([[hx - .23, y2 + .05, .1], [hx - .23, y2 - .45, .1], [hx - .15, y2 - .62, .1], [-.09, y2 - 1.55, .1], [-.05, y2 - 1.7, .05], [-.05, .1, .05]], .05, .04));
    },
    aspects: { S1: ['1'], S2: ['2'], Off: [] },
  },
  C12m: {
    label: 'C 1/2 m', type: '4-lamp older semaphore', photo: 'SO',
    build(root, bag, M) {
      const y0 = 4.9, y4 = y0 - 3 * P;
      head(bag, root, M, { lamps: ['green', 'red', 'green', 'white'], w: .6, x: 0, y: y0, board: 'black_paint', hood: 'wing', bare: [3], bolts: 'seam' });
      sign(root, bag, 'plate_C12m', { x: 0, y: y4 - .312, z: .185, w: .225, h: .16, seed: 33, wear: .7, bg: '#e9e6df', draw(x, W, H) { txt(x, 'C', W * .47, H * .84, H * .82, 700, FONTC, 'right'); txt(x, '1', W * .56, H * .56, H * .5, 700, FONTC); txt(x, '2', W * .73, H * .86, H * .5, 700, FONTC); x.lineWidth = 9; x.strokeStyle = '#121212'; x.beginPath(); x.moveTo(W * .56, H * .84); x.lineTo(W * .71, H * .26); x.stroke(); txt(x, 'm', W * .86, H * .27, H * .26, 600, FONT); } });
      handles(bag, 0, y4 - .3, .56, 'white_rust', .19);
      const q = bag.q; base(bag, 0, y4, y4 - .31, 'white_rust', 'rusty_steel'); bag.add('white_rust', toCreasedNormals(lathe([[0, y4 - .3], [.15, y4 - .3], [.15, y4 - .41], [.095, y4 - .5], [.08, y4 - .52], [.08, y4 - .62]].reverse(), q.cyl), .5));
      if (q.bolts) for (let k = 0; k < 8; k++) bag.hex('rusty_steel', T(Math.cos(k * PI / 4) * .152, y4 - .37, Math.sin(k * PI / 4) * .152).multiply(T(0, 0, 0, 0, -k * PI / 4).multiply(T(0, 0, 0, 0, 0, -PI / 2))), .009);
      const top = y4 - .6, b = [[.12, .3, 'red_paint']]; let yy = .3, i = 1; while (yy < top - .01) { const e = Math.min(top, yy + .5); b.push([yy, e, i++ % 2 ? 'white_rust' : 'red_paint']); yy = e; }
      post(bag, { r: .07, cap: 'none', bands: b });
      bag.add('black_paint', channel([[-.19, y4 - .1, -.05], [-.19, y4 - .5, -.05], [-.095, y4 - .75, -.02], [-.095, .1, -.02]], .045, .04));
    },
    aspects: { S1: ['2'], S2: ['1'], SO: ['1', '3'], Ms2: ['4'], Sz: ['4f'], Off: [] },
  },
  C101: {
    label: 'C101 2/4', type: '5-lamp semaphore with separate orange disc', photo: 'Photo',
    build(root, bag, M) {
      const hx = .43, y5 = Y0 - 4 * P, y4 = Y0 - 3 * P, dx = -.4;
      head(bag, root, M, { lamps: ['green', 'orange', 'red', 'orange', 'white'], w: .56, x: hx, y: Y0, board: 'grey_board', hoodMat: 'brown_hood', hood: 'tube', bolts: 'columns', ring: 'grey_board' });
      head(bag, root, M, { lamps: ['orange'], w: .56, x: dx, y: y4 + .02, board: 'grey_board', hoodMat: 'brown_hood', hood: 'tube', bolts: 'disc', ring: 'grey_board', name: 'side', seams: false });
      sign(root, bag, 'plate_C101', { x: hx, y: y5 - .345, z: .19, w: .225, h: .245, seed: 44, wear: .6, bg: '#dcdcdf', draw(x, W, H) { txt(x, 'C101', W / 2, H * .5, H * .47, 500, FONT); x.fillRect(W * .05, H * .585, W * .9, 5); txt(x, '2/4', W / 2, H * .9, H * .28, 500, FONT); } });
      handles(bag, hx, y5 - .28, .56, 'grey_paint', .22);
      arm(bag, { hx, y: y5 - .68, top: y5 - .37, yl: y5, mat: 'grey_paint', pr: .07 });
      arm(bag, { hx: dx, y: y4 - .67, top: y4 - .27, yl: y4 + .02, mat: 'grey_paint', stub: 'white_rust', pr: .07 });
      post(bag, { r: .07, cap: 'flat', bands: bands(y5 - 1.05, Y0 + .42, 'grey_paint') });
      collar(bag, 0, Y0 + .3, .07, 'rusty_steel', .03); collar(bag, 0, Y0 + .04, .07, 'rusty_steel', .04);
      bag.add('rusty_steel', box(.13, .035, .008), T(.15, Y0 + .04, .02));
      for (const y of [y4 - .1, y5 + .2]) bag.add('grey_paint', rod(bag.q, [[.07, y + .1, -.02], [.12, y - .05, -.02], [hx - .15, y - .1, -.02]], .008));
      bag.add('black_paint', channel([[hx + .16, y5 - .28, -.02], [hx + .16, y5 - .5, -.02], [.1, y5 - 1.1, -.02], [.08, y5 - 1.3, -.02], [.08, .1, -.02]], .045, .035));
    },
    aspects: { Photo: ['4', 'X'], S1: ['3'], S5: ['2'], S10: ['1', '4'], S11: ['1f', '4'], S12: ['2f', '4'], S13: ['2', '4'], Ms2: ['5'], Sz: ['5f'], Off: [] },
  },
};
function bands(split, top, upper) {                     // red/white semi-automatic mast below, plain above
  const b = []; let y = .12, e = .4, i = 0; while (y < split - .01) { b.push([y, Math.min(e, split), i++ % 2 ? 'white_rust' : 'red_paint']); y = Math.min(e, split); e = y + .5; }
  b.push([split, top, upper]); return b;
}
function lightBar(bag, root, M, x, y, z) {              // y = centre, box .62 x .6; top row green, bottom row orange
  const { q } = bag, mat = 'black_blue', w = .62, h = .6;
  bag.add(mat, rbox(q, w - .03, h, .2, .008), T(x, y, z - .02));
  const side = new THREE.Shape(); side.moveTo(-.1, h / 2).lineTo(.25, h / 2).lineTo(.25, .02).lineTo(.115, -.1).lineTo(.095, -h / 2).lineTo(-.1, -h / 2).closePath();
  for (const s of [-1, 1]) bag.add(mat, new THREE.ExtrudeGeometry(side, { depth: .005, bevelEnabled: false }), T(x + s * (w / 2) + .0025, y, z, 0, -PI / 2));
  bag.add(mat, box(w + .008, .005, .36), T(x, y + h / 2, z + .078)); bag.add('rusty_steel', box(w + .008, .006, .004), T(x, y + h / 2, z + .259));
  bag.add(mat, box(w - .01, .004, .03), T(x, y - .1, z + .094)); bag.add(mat, box(w - .02, .19, .006), T(x, y - .2, z + .084));
  if (q.bolts) for (const s of [-1, 1]) { for (const d of [-.13, -.27]) bag.dome(mat, x + s * .27, y + d, z + .088, .007); for (const d of [.22, .05, -.18]) bag.hex(mat, T(x + s * (w / 2 + .003), y + d, z, 0, 0, -s * PI / 2), .008, .006); }
  const f = lathe([[.0, -.14], [.075, -.14], [.17, 0], [0, 0]], 4); bag.add(mat, toCreasedNormals(f, .3), T(x - .02, y - h / 2, z - .02, 0, PI / 4));
  for (const d of [.17, -.2]) uclamp(bag, 0, y + d, .068, 'galvanised', 'rusty_steel', -1);
  // ribbed glass bricks
  const seg = [], n = q.ribs, gw = .158, gh = .058;
  const s = new THREE.Shape(); s.moveTo(-gw / 2, 0); for (let i = 0; i < n; i++) { const a = -gw / 2 + gw * i / n, st = gw / n, c = .02 * (1 - ((i + .5) / n * 2 - 1) ** 4); s.lineTo(a + .0002, c); s.quadraticCurveTo(a + st / 2, c + .012, a + st - .0002, c); } s.lineTo(gw / 2, 0).closePath();
  const brick = () => new THREE.ExtrudeGeometry(s, { depth: gh, bevelEnabled: false, curveSegments: q.bolts ? 5 : 1 });
  for (const [name, col, dy] of [['bar_green', 'green', .17], ['bar_orange', 'orange', 0]]) {
    const gs = [];
    for (const k of [-1, 0, 1]) {
      const g = norm(toCreasedNormals(brick(), .7)).applyMatrix4(T(0, gh / 2, 0, PI / 2)); planarUV(g, -gw * 1.1, -gw * 1.1, gw * 2.2, gw * 2.2); g.translate(k * .178, 0, 0); gs.push(g);
      bag.add('black_blue', frame(gw + .012, gh + .012, .006, .012), T(x + k * .178, y + dy, z + .08));
    }
    const m = new THREE.Mesh(mergeVertices(mergeGeometries(gs)), lensMat(M, col, name, 'soft_')); m.name = name; m.position.set(x, y + dy, z + .081); m.userData = { role: 'bar', color: col }; root.add(m);
  }
}
function frame(w, h, t, d) { const s = rrect(w, h, .004), p = new THREE.Path(rrect(w - 2 * t, h - 2 * t, .003).getPoints(3)); s.holes.push(p); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 }); }
function w20(bag, root, M, x, y, z) {                   // two downward arrows
  const w = .285, h = .39, { q } = bag, mat = 'black_paint', face = rrect(w, h, .006);
  const arrow = P2 => { const s = new P2(), a = .018, b = .037; s.moveTo(-a, .13); s.lineTo(a, .13); s.lineTo(a, -.055); s.lineTo(b, -.055); s.lineTo(0, -.1); s.lineTo(-b, -.055); s.lineTo(-a, -.055); s.lineTo(-a, .13); return s; };
  const off = .055, gs = [];
  for (const s of [-1, 1]) { const p = arrow(THREE.Path); face.holes.push(new THREE.Path(p.getPoints().map(v => new THREE.Vector2(v.x + s * off, v.y + .03)).reverse())); const g = norm(new THREE.ShapeGeometry(arrow(THREE.Shape))); planarUV(g, -.21, -.21, .42, .42); g.translate(s * off, .03, 0); gs.push(g); }
  bag.add(mat, new THREE.ExtrudeGeometry(face, { depth: .004, bevelEnabled: false, curveSegments: 3 }), T(x, y, z));
  bag.add(mat, frame(w + .01, h + .01, .006, .028), T(x, y, z - .004)); bag.add(mat, rbox(q, w - .004, h - .004, .11, .008), T(x, y, z - .062));
  for (const u of [-1, 1]) for (const v of [-1, 1]) bag.dome('rusty_steel', x + u * .125, y + v * .178, z + .004, .006);
  for (const d of [.12, -.12]) uclamp(bag, 0, y + d, .06, 'galvanised', 'rusty_steel', -1);
  const m = new THREE.Mesh(mergeVertices(mergeGeometries(gs)), lensMat(M, 'orange', 'w20_arrows', 'soft_')); m.name = 'w20_arrows'; m.position.set(x, y, z + .0012); m.userData = { role: 'indicator', color: 'orange' }; root.add(m);
}
function buildSignal(id, M, lod = 0) {
  const s = SPECS[id], root = new THREE.Group(), bag = new Bag(LOD[lod]); root.name = 'signal_' + id;
  s.build(root, bag, M); root.add(bag.meshes(M, 'body')); return root;
}

/* ---------- runtime: works on built signals AND on the loaded GLBs ---------- */
const LIT = EMIT;
class SignalController {
  constructor(root, id, { flashHz = 1.8 } = {}) {
    this.id = id; this.flashHz = flashHz; this.l = {}; this.state = {}; this.lvl = {}; this.gain = 1;
    root.traverse(o => { if (!o.isMesh) return; const m = /^lamp_(\d)_(\w+?)$|^side_1_(\w+)$|^bar_(green|orange)$|^w20_arrows$/.exec(o.name); if (!m) return;
      const key = m[1] ?? (m[3] ? 'X' : m[4] ? (m[4] === 'green' ? 'G' : 'O') : 'W20'); o.material = o.material.clone(); this.l[key] = [o.material, LIT[m[2] ?? m[3] ?? m[4] ?? 'orange']]; });
    this.set('Off');
  }
  set(aspect) { const a = SPECS[this.id].aspects[aspect]; if (!a) throw Error(`${this.id} cannot show ${aspect}`); this.aspect = aspect; for (const k in this.l) this.state[k] = a.includes(k) ? 1 : a.includes(k + 'f') ? 2 : 0; }
  update(t, dt = .016) {                               // t, dt in seconds
    const on = (t * this.flashHz) % 1 < .5;
    for (const k in this.l) {
      const lit = this.state[k] === 1 || (this.state[k] === 2 && on), [m, i] = this.l[k];
      const T = this.lvl[k] = filament(this.lvl[k] ?? 0, lit, dt), L = T ** 6;      // light rises far more steeply than temperature
      m.emissiveIntensity = L < .003 ? 0 : i * L * this.gain;
      m.emissive.setRGB(1, .62 + .38 * L, .4 + .6 * L);                             // a cool filament glows redder
    }
  }
}
// Tungsten filament temperature, 0 = cold, 1 = operating. Cold resistance is low, so it heats fast at first,
// then creeps up to full brightness; when switched off it radiates away and leaves a short afterglow.
const FILAMENT_TAU = .16;                       // seconds; larger = lazier bulb
function filament(T, on, dt) {
  for (let left = Math.min(dt, 2); left > 0; left -= .004) {
    const h = Math.min(.004, left);
    T += h / FILAMENT_TAU * ((on ? 1 / (.3 + .7 * T) : 0) - T ** 4 - (on ? 0 : .3 * T));
  }
  return Math.min(1, Math.max(0, T));
}

/* ===== adaptor for the Łazy ŁA sim: same shape of answer as Track.main() =====
   faces +x, mast foot at 0/0/0, head beside the mast at -z, metres. */
SPECS.simMain = { build(root, bag, M, o) { simSignal(root, bag, M, o); } };
function simSignal(root, bag, M, o) {
  const lamps = o.lamps, n = lamps.length, hx = .43, yT = 5.24 + (n - 1) * P / 2, yB = yT - (n - 1) * P, m = o.look === 'black' ? ['black_paint', 'black_paint', 'brow', 'seam', 'black_paint'] : ['grey_board', 'brown_hood', 'tube', 'columns', 'grey_board'];
  head(bag, root, M, { lamps, w: .6, x: hx, y: yT, board: m[0], hoodMat: m[1], hood: m[2], bolts: m[3], ring: m[4] });
  handles(bag, hx, yB - .28, .56, 'grey_paint', .22);
  arm(bag, { hx, y: yB - .68, top: yB - .37, yl: yB, mat: 'grey_paint', pr: .067 });
  post(bag, { r: .067, cap: 'flat', bands: o.block ? [[.12, yT + .42, 'white_rust']] : bands(yB - 1.05, yT + .42, 'grey_paint') });
  collar(bag, 0, yT + .3, .067, 'rusty_steel', .03); collar(bag, 0, yT + .04, .067, 'rusty_steel', .04); bag.add('rusty_steel', box(.13, .035, .008), T(.15, yT + .04, .02));
  bag.add('black_paint', channel([[hx + .16, yB - .28, -.02], [hx + .16, yB - .5, -.02], [.1, yB - 1.1, -.02], [.08, yB - 1.3, -.02], [.08, .1, -.02]], .045, .035));
  o.plate = [.2, yB - .345, -hx, .225, .245]; o.top = yT + .43;
}
let MATS = null;
window.SignalKit = {
  makeMaterials, buildSignal, SignalController, filament, SPECS,
  /* o: { lamps: ['green','orange','red','orange','white'], block: true for a white mast, look: 'grey' | 'black' }
     returns { parts: [{ mat, geo, lite }], lamps: [{ k, x, y, z, r }], plate: [x, y, z, w, h], top }
     geo = full detail, lite = distance mesh with the same material (null where the distance mesh has none). */
  async sim(o) {
    MATS ||= await makeMaterials(512); const rot = new THREE.Matrix4().makeRotationY(PI / 2), out = [], by = {}, lamps = [];
    for (const l of [0, 1]) {
      const root = new THREE.Group(), bag = new Bag(LOD[l]); simSignal(root, bag, MATS, o); root.add(bag.meshes(MATS, 'body')); root.updateMatrixWorld(true);
      const g = {}; root.traverse(q => { if (!q.isMesh) return; const geo = q.geometry.clone().applyMatrix4(q.matrixWorld).applyMatrix4(rot); let k = q.material.name, m = q.material;
        if (q.userData.role === 'lamp') { k = 'glass_' + q.userData.color; m = by[k]?.mat || Object.assign(q.material, { name: k }); if (!l) { const v = q.position.clone().applyMatrix4(rot); lamps.push({ k: q.userData.color, x: v.x + .03, y: v.y, z: v.z, r: R }); } }
        (g[k] ||= { mat: m, l: [] }).l.push(geo); });
      for (const k in g) { const geo = g[k].l.length > 1 ? mergeGeometries(g[k].l) : g[k].l[0]; if (!l) out.push(by[k] = { name: k, mat: g[k].mat, geo, lite: null }); else if (by[k]) by[k].lite = geo; }
    }
    return { parts: out, lamps, plate: o.plate, top: o.top };
  },
};
})();
