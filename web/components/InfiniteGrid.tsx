"use client";

// Fisheye Infinite Grid from Componentry by Harsh Jadhav
// Copyright (c) 2026 Harsh Jadhav. Licensed under MIT: https://github.com/harshjdhv/componentry/blob/main/LICENSE
// Source: https://github.com/harshjdhv/componentry (0fd9e13), via craftwork.design
// OndEsta experiment (branch experiment/infinite-grid): demo items removed, tiles link to item pages.
import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  type HTMLAttributes,
  useEffect,
  useRef,
  useState,
  useId,
  useSyncExternalStore,
} from "react";

const cn = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export interface FisheyeGridItem {
  /** Image displayed inside the tile. */
  image: string;
  /** Accessible description for the image. */
  alt: string;
  /** Primary tile label. */
  title?: string;
  /** Secondary tile label, such as a year or category. */
  meta?: string;
  /** Page opened when the tile is clicked. */
  href: string;
}

export interface FisheyeInfiniteGridProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
> {
  /** Items repeated across the infinite field. */
  items: FisheyeGridItem[];
  /** Width of each tile in CSS pixels. */
  tileWidth?: number;
  /** Height of each tile in CSS pixels. */
  tileHeight?: number;
  /** Space between tiles in CSS pixels. */
  gap?: number;
  /** Strength of the lens warp. Set to 0 for a flat grid. */
  lensStrength?: number;
  /** Visual treatment for the grid surface and tile chrome. */
  theme?: "dark" | "light" | "system";
  /** Distance of the subtle ambient hover drift in CSS pixels. */
  hoverNudge?: number;
  /** Momentum retained after releasing a drag, from 0 to 1. */
  inertia?: number;
  /** Amount of movement produced by trackpad or mouse-wheel input. */
  wheelSensitivity?: number;
  /** Additional classes applied to the root container. */
  className?: string;
}

const POSITION_KEY = "ondesta-infinito-pos";

// theme="system": follows a "dark"/"light" class on <html>, else the OS setting (external store: no setState in an effect)
const DARK_QUERY = "(prefers-color-scheme: dark)";
const subscribeSystemTheme = (onChange: () => void) => {
  const mediaQuery = window.matchMedia(DARK_QUERY);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  mediaQuery.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    mediaQuery.removeEventListener("change", onChange);
  };
};
const systemThemeNow = (): "dark" | "light" => {
  const root = document.documentElement;
  return root.classList.contains("dark") || (!root.classList.contains("light") && window.matchMedia(DARK_QUERY).matches) ? "dark" : "light";
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;

  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform sampler2D u_texture;
  uniform vec2 u_resolution;
  uniform vec2 u_atlas_size;
  uniform vec2 u_offset;
  uniform float u_curvature;
  varying vec2 v_uv;

  void main() {
    vec2 centered = v_uv * 2.0 - 1.0;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 lens = vec2(centered.x * aspect, centered.y);
    float radius = dot(lens, lens) / (aspect * aspect + 1.0);
    float curve = u_curvature * (0.34 * radius + 0.12 * radius * radius);
    vec2 warped = lens / (1.0 + curve);
    vec2 warped_uv = vec2(warped.x / aspect, warped.y) * 0.5 + 0.5;
    vec2 world = vec2(
      warped_uv.x * u_resolution.x - u_offset.x,
      (1.0 - warped_uv.y) * u_resolution.y - u_offset.y
    );
    vec2 atlas_uv = fract(world / u_atlas_size);
    vec4 color = texture2D(u_texture, vec2(atlas_uv.x, 1.0 - atlas_uv.y));
    float edgeShade = clamp(radius * u_curvature * 0.12, 0.0, 0.24);
    color.rgb *= 1.0 - edgeShade;
    gl_FragColor = color;
  }
`;

function createShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext) {
  const vertex = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vertex || !fragment) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

// Word wrap for the canvas tile label: at most two lines, "…" when even two do not fit
function wrapTwoLines(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines = [""];
  for (const word of text.split(/\s+/)) {
    const last = lines.length - 1;
    const joined = lines[last] ? `${lines[last]} ${word}` : word;
    if (context.measureText(joined).width <= maxWidth || !lines[last] || last === 1) lines[last] = joined;
    else lines.push(word);
  }
  let last = lines[lines.length - 1]!;
  if (context.measureText(last).width > maxWidth) {
    while (last && context.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

function drawCoverImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (image.naturalWidth - sourceWidth) / 2;
  const sourceY = (image.naturalHeight - sourceHeight) / 2;
  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    x,
    y,
    width,
    height,
  );
}

export function FisheyeInfiniteGrid({
  items,
  tileWidth = 238,
  tileHeight = 272,
  gap = 0,
  lensStrength = 0.24,
  theme = "system",
  hoverNudge = 16,
  inertia = 0.94,
  wheelSensitivity = 0.42,
  className,
  style,
  "aria-label": ariaLabel = "Grade infinita de itens",
  ...rest
}: FisheyeInfiniteGridProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const positionRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    x: 0,
    y: 0,
    time: 0,
    moved: 0,
  });
  const nudgeRef = useRef<{
    startedAt: number;
    x: number;
    y: number;
  } | null>(null);
  const reducedMotionRef = useRef(false);
  const systemTheme = useSyncExternalStore(subscribeSystemTheme, systemThemeNow, () => "dark" as const);
  const resolvedTheme = theme === "system" ? systemTheme : theme;
  const resolvedItems = items; // caller guarantees at least one item
  // the tile under the mouse, redrawn as a bigger HTML card over the canvas (screen px, relative to the grid)
  const [hover, setHover] = useState<{ item: FisheyeGridItem; x: number; y: number; scale: number; keyboard?: boolean } | null>(null);
  const [announcement, setAnnouncement] = useState(""); // keyboard choice, read by screen readers
  const hintId = useId();
  const router = useRouter();

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const program = createProgram(gl);
    if (!program) return;

    // back from an item page: start where the visitor left (per tab, gone when the tab closes)
    try {
      const saved = JSON.parse(sessionStorage.getItem(POSITION_KEY) ?? "null");
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) positionRef.current = { x: saved.x, y: saved.y };
    } catch {} // bad JSON: start at the origin

    const positionBuffer = gl.createBuffer();
    const texture = gl.createTexture();
    if (!positionBuffer || !texture) return;

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const positionLocation = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const resolutionLocation = gl.getUniformLocation(program, "u_resolution");
    const atlasSizeLocation = gl.getUniformLocation(program, "u_atlas_size");
    const offsetLocation = gl.getUniformLocation(program, "u_offset");
    const curvatureLocation = gl.getUniformLocation(program, "u_curvature");
    const textureLocation = gl.getUniformLocation(program, "u_texture");

    const safeTileWidth = Math.max(140, tileWidth);
    const safeTileHeight = Math.max(150, tileHeight);
    const safeGap = Math.max(0, gap);
    const cellWidth = safeTileWidth + safeGap;
    const cellHeight = safeTileHeight + safeGap;
    // square-ish atlas: the original capped columns at 4, so >60 items passed MAX_TEXTURE_SIZE (4096 on many phones)
    const atlasColumns = Math.max(2, Math.ceil(Math.sqrt(resolvedItems.length)));
    const atlasRows = Math.max(
      2,
      Math.ceil(resolvedItems.length / atlasColumns),
    );
    const atlas = document.createElement("canvas");
    atlas.width = Math.ceil(atlasColumns * cellWidth);
    atlas.height = Math.ceil(atlasRows * cellHeight);
    const atlasContext = atlas.getContext("2d");
    if (!atlasContext) return;

    const loadedImages: Array<HTMLImageElement | null> = Array.from(
      { length: resolvedItems.length },
      () => null,
    );
    let disposed = false;
    let animationFrame = 0;
    let previousFrame = performance.now();
    let viewWidth = 1;
    let viewHeight = 1;

    const uploadAtlas = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        atlas,
      );
    };

    const drawAtlas = () => {
      const light = resolvedTheme === "light";
      atlasContext.fillStyle = light ? "#f1efe9" : "#060606";
      atlasContext.fillRect(0, 0, atlas.width, atlas.height);
      atlasContext.textBaseline = "middle";

      for (let index = 0; index < atlasColumns * atlasRows; index += 1) {
        const item = resolvedItems[index % resolvedItems.length]!;
        const image = loadedImages[index % resolvedItems.length];
        const column = index % atlasColumns;
        const row = Math.floor(index / atlasColumns);
        const x = column * cellWidth;
        const y = row * cellHeight;
        const inset = Math.max(12, Math.round(safeTileWidth * 0.07));
        const footerHeight = Math.max(32, Math.round(safeTileHeight * 0.14));
        const imageWidth = safeTileWidth - inset * 2;
        const imageHeight = safeTileHeight - inset * 2 - footerHeight;

        atlasContext.fillStyle = light ? "#f8f6f0" : "#080808";
        atlasContext.fillRect(x, y, safeTileWidth, safeTileHeight);
        atlasContext.strokeStyle = light
          ? "rgba(0,0,0,0.12)"
          : "rgba(255,255,255,0.09)";
        atlasContext.lineWidth = 1;
        atlasContext.beginPath();
        atlasContext.moveTo(x + 0.5, y);
        atlasContext.lineTo(x + 0.5, y + safeTileHeight);
        atlasContext.moveTo(x, y + 0.5);
        atlasContext.lineTo(x + safeTileWidth, y + 0.5);
        atlasContext.stroke();

        atlasContext.fillStyle = light
          ? "rgba(0,0,0,0.04)"
          : "rgba(255,255,255,0.035)";
        atlasContext.fillRect(x + inset, y + inset, imageWidth, imageHeight);
        if (image?.complete && image.naturalWidth > 0) {
          drawCoverImage(
            atlasContext,
            image,
            x + inset,
            y + inset,
            imageWidth,
            imageHeight,
          );
          atlasContext.fillStyle = light
            ? "rgba(0,0,0,0.08)"
            : "rgba(0,0,0,0.22)";
          atlasContext.fillRect(x + inset, y + inset, imageWidth, imageHeight);
        }

        atlasContext.strokeStyle = light
          ? "rgba(0,0,0,0.1)"
          : "rgba(255,255,255,0.1)";
        atlasContext.strokeRect(
          x + inset + 0.5,
          y + inset + 0.5,
          imageWidth - 1,
          imageHeight - 1,
        );

        const labelY = y + safeTileHeight - inset - footerHeight / 2 + 5;
        const fontSize = Math.max(8, Math.round(safeTileWidth * 0.038));
        atlasContext.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        atlasContext.fillStyle = light
          ? "rgba(0,0,0,0.72)" // ≥ 4.5:1 on the tile even with the lens edge shade (was 0.5: 3.9:1)
          : "rgba(255,255,255,0.72)";
        const title = (item.title ?? item.alt).toUpperCase();
        const metaWidth = item.meta ? atlasContext.measureText(item.meta).width + 8 : 0;
        const lines = wrapTwoLines(atlasContext, title, imageWidth - metaWidth);
        const lineHeight = fontSize * 1.25;
        lines.forEach((line, n) =>
          atlasContext.fillText(line, x + inset, labelY + (n - (lines.length - 1) / 2) * lineHeight),
        );
        if (item.meta) {
          atlasContext.textAlign = "right";
          atlasContext.fillText(item.meta, x + safeTileWidth - inset, labelY);
          atlasContext.textAlign = "left";
        }
      }

      uploadAtlas();
    };

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => {
      reducedMotionRef.current = motionQuery.matches;
    };
    syncMotionPreference();
    motionQuery.addEventListener("change", syncMotionPreference);

    const safeInertia = clamp(inertia, 0, 0.98);

    const currentNudge = (time: number) => {
      const nudge = nudgeRef.current;
      if (!nudge) return { x: 0, y: 0, active: false };

      const elapsed = Math.max(0, time - nudge.startedAt);
      const progress = clamp(elapsed / 520, 0, 1);
      const settled = 1 - Math.pow(1 - progress, 3);
      const breathing = 1 + Math.sin(elapsed * 0.0042) * 0.07;
      const amount = settled * breathing;

      return {
        x: nudge.x * amount,
        y: nudge.y * amount,
        active: true,
      };
    };

    const renderGrid = (time: number) => {
      const nudge = currentNudge(time);
      gl.useProgram(program);
      gl.uniform2f(resolutionLocation, viewWidth, viewHeight);
      gl.uniform2f(atlasSizeLocation, atlas.width, atlas.height);
      gl.uniform2f(
        offsetLocation,
        positionRef.current.x + nudge.x,
        positionRef.current.y + nudge.y,
      );
      gl.uniform1f(curvatureLocation, clamp(lensStrength, 0, 2.5));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(textureLocation, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return nudge.active;
    };

    const tick = (time: number) => {
      const delta = Math.min(32, time - previousFrame);
      previousFrame = time;
      const drag = dragRef.current;
      const velocity = velocityRef.current;

      if (!drag.active && !reducedMotionRef.current) {
        positionRef.current.x += velocity.x * delta;
        positionRef.current.y += velocity.y * delta;
        const decay = Math.pow(safeInertia, delta / 16.667);
        velocity.x *= decay;
        velocity.y *= decay;
      } else if (!drag.active) {
        velocity.x = 0;
        velocity.y = 0;
      }

      const nudgeActive = renderGrid(time);
      const hasVelocity = Math.hypot(velocity.x, velocity.y) > 0.006;

      if (drag.active || hasVelocity || nudgeActive) {
        animationFrame = requestAnimationFrame(tick);
      } else {
        velocity.x = 0;
        velocity.y = 0;
        animationFrame = 0;
      }
    };

    const requestRender = () => {
      if (animationFrame) return;
      previousFrame = performance.now();
      animationFrame = requestAnimationFrame(tick);
    };

    const resize = () => {
      const rect = root.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewWidth = Math.max(1, rect.width);
      viewHeight = Math.max(1, rect.height);
      canvas.width = Math.max(1, Math.round(viewWidth * dpr));
      canvas.height = Math.max(1, Math.round(viewHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      requestRender();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);
    resize();

    resolvedItems.forEach((item, index) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        if (disposed) return;
        loadedImages[index] = image;
        drawAtlas();
        requestRender();
      };
      image.onerror = () => {
        if (disposed) return;
        drawAtlas();
        requestRender();
      };
      image.src = item.image;
    });
    drawAtlas();

    const commitNudge = (time: number) => {
      const nudge = currentNudge(time);
      if (!nudgeRef.current && !nudge.active) return;
      positionRef.current.x += nudge.x;
      positionRef.current.y += nudge.y;
      nudgeRef.current = null;
    };

    const onPointerEnter = (event: PointerEvent) => {
      if (
        event.pointerType !== "mouse" ||
        event.buttons !== 0 ||
        reducedMotionRef.current ||
        dragRef.current.active ||
        hoverNudge <= 0
      ) {
        return;
      }

      const rect = root.getBoundingClientRect();
      const fromLeft = event.clientX < rect.left + rect.width / 2;
      const fromTop = event.clientY < rect.top + rect.height / 2;
      nudgeRef.current = {
        startedAt: performance.now(),
        x: (fromLeft ? 1 : -1) * hoverNudge,
        y: (fromTop ? 1 : -1) * hoverNudge * 0.42,
      };
      requestRender();
    };

    const onPointerLeave = () => {
      hideHover();
      if (dragRef.current.active) return;
      commitNudge(performance.now());
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary) return;
      hideHover();
      commitNudge(performance.now());
      dragRef.current = {
        active: true,
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
        moved: 0,
      };
      velocityRef.current = { x: 0, y: 0 };
      root.dataset.dragging = "true";
      root.setPointerCapture(event.pointerId);
      requestRender();
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      showHover(event);
      if (!drag.active || drag.pointerId !== event.pointerId) return;

      const bounds = root.getBoundingClientRect();
      const outsidePreview =
        event.clientX <= bounds.left ||
        event.clientY <= bounds.top ||
        event.clientX >= bounds.right ||
        event.clientY >= bounds.bottom;
      if (outsidePreview) {
        drag.active = false;
        root.dataset.dragging = "false";
        if (root.hasPointerCapture(event.pointerId)) {
          root.releasePointerCapture(event.pointerId);
        }
        requestRender();
        return;
      }

      const time = performance.now();
      const deltaTime = Math.max(8, time - drag.time);
      const deltaX = event.clientX - drag.x;
      const deltaY = event.clientY - drag.y;
      drag.moved += Math.abs(deltaX) + Math.abs(deltaY);
      positionRef.current.x += deltaX;
      positionRef.current.y += deltaY;
      velocityRef.current.x = clamp(deltaX / deltaTime, -2.4, 2.4);
      velocityRef.current.y = clamp(deltaY / deltaTime, -2.4, 2.4);
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.time = time;
      requestRender();
    };

    // Same mapping as FRAGMENT_SHADER, run for one point: screen pixel → atlas cell → item and its tile origin in world px
    const tileAt = (clientX: number, clientY: number) => {
      const rect = root.getBoundingClientRect();
      const aspect = viewWidth / viewHeight;
      const lx = ((clientX - rect.left) / viewWidth * 2 - 1) * aspect;
      const ly = 1 - (clientY - rect.top) / viewHeight * 2;
      const radius = (lx * lx + ly * ly) / (aspect * aspect + 1);
      const k = clamp(lensStrength, 0, 2.5);
      const warp = 1 + k * (0.34 * radius + 0.12 * radius * radius);
      const wx = (lx / warp / aspect) * 0.5 + 0.5;
      const wy = (ly / warp) * 0.5 + 0.5;
      const mod = (v: number, m: number) => ((v % m) + m) % m;
      const worldX = wx * viewWidth - positionRef.current.x;
      const worldY = (1 - wy) * viewHeight - positionRef.current.y;
      const ax = mod(worldX, atlas.width);
      const ay = mod(worldY, atlas.height);
      if (ax % cellWidth > safeTileWidth || ay % cellHeight > safeTileHeight) return null; // in the gap
      const index = Math.floor(ay / cellHeight) * atlasColumns + Math.floor(ax / cellWidth);
      return { item: resolvedItems[index % resolvedItems.length]!, ox: worldX - (ax % cellWidth), oy: worldY - (ay % cellHeight) };
    };

    // The reverse: world px → screen px. The lens has no closed-form inverse; a few fixed-point steps converge
    // because the warp is mild (≤ 1.5× at the corners). scale ≈ how much the lens enlarges that spot.
    const toScreen = (worldX: number, worldY: number) => {
      const aspect = viewWidth / viewHeight;
      const tx = ((worldX + positionRef.current.x) / viewWidth * 2 - 1) * aspect;
      const ty = 1 - (worldY + positionRef.current.y) / viewHeight * 2;
      const k = clamp(lensStrength, 0, 2.5);
      let warp = 1;
      for (let i = 0; i < 8; i += 1) {
        const radius = ((tx * warp) ** 2 + (ty * warp) ** 2) / (aspect * aspect + 1);
        warp = 1 + k * (0.34 * radius + 0.12 * radius * radius);
      }
      return { x: ((tx * warp) / aspect * 0.5 + 0.5) * viewWidth, y: (0.5 - (ty * warp) * 0.5) * viewHeight, scale: warp };
    };

    let hoverKey = "";
    const showHover = (event: PointerEvent) => {
      const tile = event.pointerType === "mouse" && !dragRef.current.active ? tileAt(event.clientX, event.clientY) : null;
      const moving = Math.hypot(velocityRef.current.x, velocityRef.current.y) > 0.006;
      const key = tile && !moving ? `${tile.ox},${tile.oy}` : "";
      if (key === hoverKey) return;
      hoverKey = key;
      setHover(tile && key ? { item: tile.item, ...toScreen(tile.ox + safeTileWidth / 2, tile.oy + safeTileHeight / 2) } : null);
    };
    const hideHover = () => {
      hoverKey = "";
      setHover(null);
    };

    const endDrag = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== event.pointerId) return;
      // a press that barely moved is a click: open the tile under it
      const tile = event.type === "pointerup" && drag.moved < 6 ? tileAt(event.clientX, event.clientY) : null;
      if (tile) router.push(tile.item.href);
      drag.active = false;
      root.dataset.dragging = "false";
      if (root.hasPointerCapture(event.pointerId)) {
        root.releasePointerCapture(event.pointerId);
      }
      requestRender();
    };

    const cancelDrag = () => {
      const drag = dragRef.current;
      if (!drag.active) return;
      drag.active = false;
      root.dataset.dragging = "false";
      if (root.hasPointerCapture(drag.pointerId)) {
        root.releasePointerCapture(drag.pointerId);
      }
      requestRender();
    };

    // Keyboard: the tile at the centre is the chosen one. It is snapped to the exact centre (no lens warp there),
    // shown as the hover card and announced; arrows move one whole tile, Enter opens it.
    const chooseCentreTile = () => {
      const rect = root.getBoundingClientRect();
      const tile = tileAt(rect.left + viewWidth / 2, rect.top + viewHeight / 2);
      if (!tile) return null;
      positionRef.current.x = viewWidth / 2 - (tile.ox + safeTileWidth / 2);
      positionRef.current.y = viewHeight / 2 - (tile.oy + safeTileHeight / 2);
      velocityRef.current = { x: 0, y: 0 };
      requestRender();
      hoverKey = `${tile.ox},${tile.oy}`;
      setHover({ item: tile.item, x: viewWidth / 2, y: viewHeight / 2, scale: 1, keyboard: true });
      setAnnouncement([tile.item.title ?? tile.item.alt, tile.item.meta].filter(Boolean).join(", "));
      return tile;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") return hideHover(); // WCAG 1.4.13: the card can be dismissed without moving
      if (event.key === "Enter") {
        const tile = chooseCentreTile();
        if (tile) router.push(tile.item.href);
        return;
      }
      const directions: Record<string, [number, number]> = {
        ArrowLeft: [cellWidth, 0],
        ArrowRight: [-cellWidth, 0],
        ArrowUp: [0, cellHeight],
        ArrowDown: [0, -cellHeight],
      };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      commitNudge(performance.now());
      chooseCentreTile(); // snap first, so one press always lands on the neighbour
      positionRef.current.x += direction[0];
      positionRef.current.y += direction[1];
      chooseCentreTile();
    };

    const onFocus = () => {
      if (root.matches(":focus-visible")) chooseCentreTile(); // keyboard focus only, not a mouse press
    };

    const onWheel = (event: WheelEvent) => {
      if (dragRef.current.active) return;
      event.preventDefault();
      hideHover();
      commitNudge(performance.now());

      const modeMultiplier =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? Math.max(viewHeight, 1)
            : 1;
      const impulse = Math.max(0, wheelSensitivity) * 0.003;
      velocityRef.current.x = clamp(
        velocityRef.current.x - event.deltaX * modeMultiplier * impulse,
        -1.25,
        1.25,
      );
      velocityRef.current.y = clamp(
        velocityRef.current.y - event.deltaY * modeMultiplier * impulse,
        -1.25,
        1.25,
      );
      requestRender();
    };

    root.addEventListener("pointerenter", onPointerEnter);
    root.addEventListener("pointerleave", onPointerLeave);
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", endDrag);
    root.addEventListener("pointercancel", endDrag);
    window.addEventListener("blur", cancelDrag);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("focus", onFocus);
    root.addEventListener("blur", hideHover);
    root.addEventListener("wheel", onWheel, { passive: false });
    requestRender();

    return () => {
      disposed = true;
      sessionStorage.setItem(POSITION_KEY, JSON.stringify(positionRef.current));
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      motionQuery.removeEventListener("change", syncMotionPreference);
      root.removeEventListener("pointerenter", onPointerEnter);
      root.removeEventListener("pointerleave", onPointerLeave);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", endDrag);
      root.removeEventListener("pointercancel", endDrag);
      window.removeEventListener("blur", cancelDrag);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("focus", onFocus);
      root.removeEventListener("blur", hideHover);
      root.removeEventListener("wheel", onWheel);
      gl.deleteTexture(texture);
      gl.deleteBuffer(positionBuffer);
      gl.deleteProgram(program);
    };
  }, [
    gap,
    hoverNudge,
    inertia,
    lensStrength,
    resolvedItems,
    resolvedTheme,
    router,
    tileHeight,
    tileWidth,
    wheelSensitivity,
  ]);

  return (
    <div
      {...rest}
      ref={rootRef}
      role="region"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-describedby={hintId}
      data-dragging="false"
      className={cn(
        "group/fisheye-grid relative isolate h-full w-full cursor-grab touch-none select-none overflow-hidden outline-none [perspective:900px] data-[dragging=true]:cursor-grabbing",
        resolvedTheme === "light"
          ? "bg-[#f1efe9] text-[#171717]"
          : "bg-[#070707] text-white",
        className,
      )}
      style={
        {
          ...style,
          WebkitFontSmoothing: "antialiased",
        } as CSSProperties
      }
    >
      <span id={hintId} className="sr-only">
        Arraste em qualquer direção ou use as setas para escolher um item e Enter para abri-lo.
      </span>
      <p aria-live="polite" className="sr-only">{announcement}</p>
      {/* the canvas is invisible to screen readers: the same items as plain links for browse mode.
          tabIndex -1: keyboard users choose inside the grid; hidden Tab stops would have no visible focus */}
      <ul className="sr-only">
        {resolvedItems.map((item) => (
          <li key={item.href}>
            <a href={item.href} tabIndex={-1}>{[item.alt, item.meta].filter(Boolean).join(", ")}</a>
          </li>
        ))}
      </ul>

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />

      {/* focus frame as its own layer: the WebGL canvas is composited above the element's own outline */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-[60] hidden border-[3px] group-focus-visible/fisheye-grid:block",
          resolvedTheme === "light" ? "border-black" : "border-white",
        )}
      />
      {hover && <HoverCard {...hover} tileWidth={Math.max(140, tileWidth)} tileHeight={Math.max(150, tileHeight)} light={resolvedTheme === "light"} />}

      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-50",
          resolvedTheme === "light"
            ? "bg-[radial-gradient(circle_at_center,transparent_48%,rgba(42,35,24,0.13)_100%)]"
            : "bg-[radial-gradient(circle_at_center,transparent_48%,rgba(0,0,0,0.28)_100%)]",
        )}
      />
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-50 h-20 bg-gradient-to-b to-transparent",
          resolvedTheme === "light" ? "from-[#f1efe9]/50" : "from-black/45",
        )}
      />
    </div>
  );
}


// The hovered tile again, as HTML: same layout as drawAtlas, card 15% bigger, title and price 30% bigger.
// pointer-events-none: the click still reaches the grid, which opens the same item.
function HoverCard({ item, x, y, scale, keyboard, tileWidth, tileHeight, light }: {
  item: FisheyeGridItem; x: number; y: number; scale: number; keyboard?: boolean; tileWidth: number; tileHeight: number; light: boolean;
}) {
  const inset = Math.max(12, Math.round(tileWidth * 0.07));
  const footerHeight = Math.max(32, Math.round(tileHeight * 0.14));
  const fontSize = Math.max(8, Math.round(tileWidth * 0.038));
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute z-40 flex flex-col shadow-2xl", keyboard && "outline-2 outline-current", light ? "bg-[#f8f6f0] text-black/70" : "bg-[#080808] text-white/70")}
      style={{ left: x, top: y, width: tileWidth, height: tileHeight, padding: inset, transform: `translate(-50%, -50%) scale(${scale * 1.15})` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.image} alt="" className="min-h-0 w-full flex-1 object-cover" />
      <div
        className="flex items-center justify-between gap-2 font-mono leading-tight font-semibold uppercase"
        style={{ minHeight: footerHeight, fontSize: (fontSize * 1.3) / 1.15 }}
      >
        <span className="line-clamp-2">{item.title ?? item.alt}</span>
        {item.meta && <span className="shrink-0">{item.meta}</span>}
      </div>
    </div>
  );
}
