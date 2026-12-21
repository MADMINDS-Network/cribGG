import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ROOM, SLOTS, type SlotDef } from '../../shared/room';
import type { InventoryItem, RoomStyle } from '../../shared/types';
import { itemTexture, labelTexture } from '../lib/itemArt';
import { floorTexture } from '../lib/surfaces';

export interface ShowroomProps {
  style: RoomStyle;
  items: Record<string, InventoryItem | undefined>;
  /** Edit mode shows empty slots and highlights the selected one. */
  editable?: boolean;
  selected?: string | null;
  focused?: string | null;
  onSlotClick?: (slotId: string) => void;
  onBackgroundClick?: () => void;
}

const HOME_CAMERA = new THREE.Vector3(0, 2.4, 5.6);
const HOME_TARGET = new THREE.Vector3(0, 2, -1);

export function Showroom(props: ShowroomProps) {
  return (
    <Canvas
      className="showroom-canvas"
      camera={{ position: HOME_CAMERA.toArray(), fov: 60, near: 0.05, far: 60 }}
      dpr={[1, 2]}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onPointerMissed={() => props.onBackgroundClick?.()}
    >
      <Scene {...props} />
    </Canvas>
  );
}

function Scene({ style, items, editable, selected, focused, onSlotClick }: ShowroomProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  return (
    <>
      <color attach="background" args={['#000']} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffffff', '#443322', 0.6]} />
      <pointLight position={[0, ROOM.height - 1.2, 0]} intensity={14} distance={20} decay={1.6} />
      <pointLight position={[-4, ROOM.height - 0.4, -3]} intensity={8} distance={12} decay={1.6} />
      <pointLight position={[4, ROOM.height - 0.4, -3]} intensity={8} distance={12} decay={1.6} />

      <Shell style={style} />

      {SLOTS.map((slot) => {
        const item = items[slot.id];
        if (!item && !editable) return slot.kind === 'pedestal' ? null : <EmptyFrame key={slot.id} slot={slot} style={style} />;
        const common = {
          slot, item, style, editable: !!editable, selected: selected === slot.id,
          onClick: onSlotClick ? (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSlotClick(slot.id); } : undefined,
        };
        return slot.kind === 'wall' ? <WallFrame key={slot.id} {...common} /> : <Pedestal key={slot.id} {...common} />;
      })}

      <OrbitControls
        ref={controls}
        makeDefault
        target={HOME_TARGET.toArray()}
        enablePan={false}
        minDistance={0.8}
        maxDistance={7}
        maxPolarAngle={Math.PI * 0.62}
        minPolarAngle={Math.PI * 0.2}
        rotateSpeed={0.5}
      />
      <CameraRig focused={focused ?? null} />
    </>
  );
}

/** Flies the camera to a slot when it is focused, and back home when cleared. */
function CameraRig({ focused }: { focused: string | null }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: OrbitControlsImpl | null };
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const wasFocused = useRef(false);

  useEffect(() => {
    const slot = SLOTS.find((s) => s.id === focused);
    if (!slot) {
      if (wasFocused.current) goal.current = { pos: HOME_CAMERA.clone(), target: HOME_TARGET.clone() };
      wasFocused.current = false;
      return;
    }
    wasFocused.current = true;
    const center = new THREE.Vector3(...slot.position);
    if (slot.kind === 'pedestal') center.y = 1.55;
    const normal = new THREE.Vector3(Math.sin(slot.rotationY), 0, Math.cos(slot.rotationY));
    const pos = slot.kind === 'wall'
      ? center.clone().addScaledVector(normal, 3.6).setY(2.3)
      : center.clone().add(new THREE.Vector3(0, 0.5, 2.4));
    goal.current = { pos, target: center };
  }, [focused]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-dt * 4);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.01 && controls.target.distanceTo(g.target) < 0.01) goal.current = null;
  });
  return null;
}

function Shell({ style }: { style: RoomStyle }) {
  const floor = useMemo(() => {
    const t = floorTexture(style.floor).clone();
    t.needsUpdate = true;
    t.repeat.set(ROOM.width / 3, ROOM.depth / 3);
    return t;
  }, [style.floor]);
  const { width: w, depth: d, height: h } = ROOM;
  const wall = <meshStandardMaterial color={style.wall} roughness={0.9} />;

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={floor} roughness={0.75} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-y={h}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={style.wall} roughness={1} />
      </mesh>
      <mesh position={[0, h / 2, -d / 2]}><planeGeometry args={[w, h]} />{wall}</mesh>
      <mesh position={[0, h / 2, d / 2]} rotation-y={Math.PI}><planeGeometry args={[w, h]} />{wall}</mesh>
      <mesh position={[-w / 2, h / 2, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[d, h]} />{wall}</mesh>
      <mesh position={[w / 2, h / 2, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[d, h]} />{wall}</mesh>

      {/* Accent light strips along the ceiling edges and the skirting */}
      {[
        { p: [0, h - 0.05, -d / 2 + 0.05], s: [w, 0.06, 0.06] },
        { p: [0, h - 0.05, d / 2 - 0.05], s: [w, 0.06, 0.06] },
        { p: [-w / 2 + 0.05, h - 0.05, 0], s: [0.06, 0.06, d] },
        { p: [w / 2 - 0.05, h - 0.05, 0], s: [0.06, 0.06, d] },
        { p: [0, 0.06, -d / 2 + 0.03], s: [w, 0.12, 0.04] },
        { p: [-w / 2 + 0.03, 0.06, 0], s: [0.04, 0.12, d] },
        { p: [w / 2 - 0.03, 0.06, 0], s: [0.04, 0.12, d] },
      ].map((b, i) => (
        <mesh key={i} position={b.p as [number, number, number]}>
          <boxGeometry args={b.s as [number, number, number]} />
          <meshBasicMaterial color={style.accent} toneMapped={false} />
        </mesh>
      ))}

      {/* crib.gg wordmark on the front wall */}
      <Wordmark style={style} />
    </group>
  );
}

function Wordmark({ style }: { style: RoomStyle }) {
  const tex = useMemo(() => labelTexture([{ text: 'crib.gg', color: style.accent, size: 64, weight: 800 }], 512, 96), [style.accent]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={[0, ROOM.height - 0.8, ROOM.depth / 2 - 0.02]} rotation-y={Math.PI}>
      <planeGeometry args={[3, 0.56]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

interface SlotProps {
  slot: SlotDef;
  item?: InventoryItem;
  style: RoomStyle;
  editable: boolean;
  selected: boolean;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
}

function useHover(clickable: boolean) {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!clickable) return;
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => { document.body.style.cursor = ''; };
  }, [hovered, clickable]);
  return {
    hovered,
    bind: {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHovered(true); },
      onPointerOut: () => setHovered(false),
    },
  };
}

function ItemLabel({ item, width, position }: { item: InventoryItem; width: number; position: [number, number, number] }) {
  const tex = useMemo(() => {
    const [weapon, skin] = item.name.split(' | ');
    return labelTexture([
      { text: skin ?? weapon, color: '#ffffff', size: 40, weight: 700 },
      { text: skin ? `${weapon}${item.exterior ? ` · ${item.exterior}` : ''}` : item.exterior ?? item.type, color: `#${item.color}`, size: 28 },
    ], 640, 130, 'rgba(12,11,16,0.85)');
  }, [item]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={position}>
      <planeGeometry args={[width, width * (130 / 640)]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

const FRAME_W = 2.5;
const FRAME_H = 1.9;

function WallFrame({ slot, item, style, editable, selected, onClick }: SlotProps) {
  const { hovered, bind } = useHover(!!onClick);
  const rarity = item ? `#${item.color}` : style.accent;
  const highlight = selected || (hovered && !!onClick);

  return (
    <group position={slot.position} rotation-y={slot.rotationY} onClick={onClick} {...bind}>
      {/* frame */}
      <mesh position-z={0.04}>
        <boxGeometry args={[FRAME_W + 0.16, FRAME_H + 0.16, 0.08]} />
        <meshStandardMaterial color={highlight ? style.accent : '#111'} metalness={0.4} roughness={0.4} />
      </mesh>
      {/* mat behind the skin, tinted with the rarity colour */}
      <mesh position-z={0.085}>
        <planeGeometry args={[FRAME_W, FRAME_H]} />
        <meshStandardMaterial color={item ? '#141418' : '#2a2a30'} emissive={rarity} emissiveIntensity={item ? 0.05 : 0.03} />
      </mesh>
      {item ? (
        <>
          <mesh position-z={0.09}>
            <planeGeometry args={[FRAME_W * 0.92, FRAME_W * 0.92 * 0.75]} />
            <meshBasicMaterial map={itemTexture(item)} transparent toneMapped={false} />
          </mesh>
          <mesh position={[0, -FRAME_H / 2 + 0.04, 0.09]}>
            <planeGeometry args={[FRAME_W, 0.08]} />
            <meshBasicMaterial color={rarity} toneMapped={false} />
          </mesh>
          <ItemLabel item={item} width={1.8} position={[0, -FRAME_H / 2 - 0.3, 0.01]} />
          <pointLight position={[0, 0, 1.1]} intensity={1.5} distance={3} color={rarity} />
        </>
      ) : (
        editable && <EmptyMarker accent={style.accent} size={0.5} z={0.09} />
      )}
    </group>
  );
}

/** Empty wall frame shown to viewers, so a room with few skins still looks intentional. */
function EmptyFrame({ slot }: { slot: SlotDef; style: RoomStyle }) {
  return (
    <group position={slot.position} rotation-y={slot.rotationY}>
      <mesh position-z={0.04}>
        <boxGeometry args={[FRAME_W + 0.16, FRAME_H + 0.16, 0.08]} />
        <meshStandardMaterial color="#111" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position-z={0.085}>
        <planeGeometry args={[FRAME_W, FRAME_H]} />
        <meshStandardMaterial color="#2a2a30" />
      </mesh>
    </group>
  );
}

function EmptyMarker({ accent, size, z }: { accent: string; size: number; z: number }) {
  return (
    <group position-z={z}>
      <mesh><planeGeometry args={[size, size * 0.16]} /><meshBasicMaterial color={accent} toneMapped={false} /></mesh>
      <mesh><planeGeometry args={[size * 0.16, size]} /><meshBasicMaterial color={accent} toneMapped={false} /></mesh>
    </group>
  );
}

function Pedestal({ slot, item, style, editable, selected, onClick }: SlotProps) {
  const { hovered, bind } = useHover(!!onClick);
  const spin = useRef<THREE.Group>(null);
  const rarity = item ? `#${item.color}` : style.accent;
  const highlight = selected || (hovered && !!onClick);

  useFrame((state, dt) => {
    if (!spin.current) return;
    spin.current.rotation.y += dt * 0.6;
    spin.current.position.y = 1.55 + Math.sin(state.clock.elapsedTime * 1.5 + slot.position[0]) * 0.05;
  });

  return (
    <group position={slot.position} onClick={onClick} {...bind}>
      <mesh position-y={0.5}>
        <cylinderGeometry args={[0.42, 0.5, 1, 48]} />
        <meshStandardMaterial color={highlight ? style.accent : '#1b1b22'} metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position-y={1.005}>
        <cylinderGeometry args={[0.38, 0.38, 0.01, 48]} />
        <meshBasicMaterial color={rarity} toneMapped={false} />
      </mesh>
      {/* glass case */}
      <mesh position-y={1.6}>
        <cylinderGeometry args={[0.6, 0.6, 1.2, 48, 1, true]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.08} roughness={0} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {item ? (
        <>
          <group ref={spin} position-y={1.55}>
            <mesh>
              <planeGeometry args={[1.1, 0.825]} />
              <meshBasicMaterial map={itemTexture(item)} transparent side={THREE.DoubleSide} toneMapped={false} alphaTest={0.02} />
            </mesh>
          </group>
          <pointLight position-y={1.4} intensity={3} distance={3} color={rarity} />
          <group position={[0, 0.55, 0.52]}>
            <ItemLabel item={item} width={0.9} position={[0, 0, 0]} />
          </group>
        </>
      ) : (
        editable && (
          <group position-y={1.55}>
            <EmptyMarker accent={style.accent} size={0.35} z={0} />
          </group>
        )
      )}
    </group>
  );
}
