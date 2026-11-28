"use client";

import { useEffect, useRef } from "react";

type Pixel = {
  x: number;
  y: number;
  radius: number;
  color: string;
  phase: number;
  speed: number;
  drift: number;
};

const WIDTH = 360;
const HEIGHT = 520;
const PALETTE = {
  deep: ["#244548", "#315954", "#3e655d", "#1f453f"],
  green: ["#31ad5c", "#44bd68", "#57c77a", "#2d9d55"],
  peach: ["#dfb28e", "#e9bd99", "#d9a980"],
  mint: ["#91d4a8", "#a1dfb4", "#83cca0"],
  brown: ["#aa7044", "#bd8050"],
};

function makePixels(): Pixel[] {
  const pixels: Pixel[] = [];
  let seed = 415;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const add = (x: number, y: number, colors: string[], radius = 4.35) => {
    pixels.push({
      x: x + (random() - 0.5) * 4.6,
      y: y + (random() - 0.5) * 4.6,
      radius: radius * (0.78 + random() * 0.38),
      color: colors[Math.floor(random() * colors.length)],
      phase: random() * Math.PI * 2,
      speed: 0.35 + random() * 0.8,
      drift: 0.6 + random() * 1.7,
    });
  };

  // Simplified coastline trace of Corfu, north oriented and projected to the canvas.
  const corfu: [number, number][] = [
    [64, 102], [70, 104], [76, 120], [75, 143], [80, 132], [89, 140],
    [84, 172], [97, 179], [97, 184], [101, 177], [102, 182], [110, 178],
    [106, 198], [113, 206], [116, 228], [131, 239], [130, 249], [144, 257],
    [156, 276], [165, 304], [161, 320], [173, 391], [192, 416], [202, 415],
    [217, 424], [232, 447], [246, 453], [271, 479], [277, 477], [284, 484],
    [288, 465], [278, 442], [265, 387], [258, 402], [241, 413], [233, 390],
    [219, 387], [204, 375], [193, 300], [194, 264], [188, 252], [190, 244],
    [194, 259], [198, 257], [197, 235], [202, 227], [188, 224], [192, 218],
    [184, 221], [174, 214], [169, 197], [166, 206], [160, 193], [163, 189],
    [165, 194], [170, 188], [161, 176], [162, 147], [178, 131], [189, 130],
    [201, 119], [209, 88], [212, 89], [209, 70], [206, 67], [204, 76],
    [196, 60], [192, 67], [179, 55], [176, 41], [163, 34], [140, 65],
    [132, 57], [125, 61], [119, 57], [103, 66], [96, 58], [87, 61],
    [85, 57], [70, 99],
  ];
  const insideCorfu = (x: number, y: number) => {
    let inside = false;
    for (let i = 0, j = corfu.length - 1; i < corfu.length; j = i, i += 1) {
      const [xi, yi] = corfu[i];
      const [xj, yj] = corfu[j];
      const crosses = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
      if (crosses) inside = !inside;
    }
    return inside;
  };
  for (let y = 40; y <= 482; y += 11) {
    const row = Math.round((y - 40) / 11);
    for (let x = 64 + (row % 2 ? 5.5 : 0); x <= 290; x += 11) {
      if (insideCorfu(x, y) && random() > 0.08) {
        const coast = corfu.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 19);
        add(x, y, coast ? PALETTE.deep : PALETTE.green, coast ? 4.5 : 4.25);
      }
    }
  }

  // A small warm pixel cluster marks Corfu Town on the island's east coast.
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      if (random() > 0.2) add(198 + col * 6, 228 + row * 6, PALETTE.peach, 3.8);
    }
  }
  return pixels;
}

const PIXELS = makePixels();

export function MovingPixels() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let frame = 0;
    let time = 0;
    let width = 0;
    let height = 0;
    const pointer = { x: -1000, y: -1000 };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = () => {
      const scale = Math.min(width / WIDTH, height / HEIGHT);
      const offsetX = (width - WIDTH * scale) / 2;
      const offsetY = (height - HEIGHT * scale) / 2;
      context.clearRect(0, 0, width, height);

      for (const pixel of PIXELS) {
        const wave = time * pixel.speed + pixel.phase;
        let x = pixel.x + Math.sin(wave) * pixel.drift;
        let y = pixel.y + Math.cos(wave * 0.8) * pixel.drift;
        const pointerX = (pointer.x - offsetX) / scale;
        const pointerY = (pointer.y - offsetY) / scale;
        const dx = x - pointerX;
        const dy = y - pointerY;
        const distance = Math.hypot(dx, dy);
        if (distance < 52) {
          const force = (1 - distance / 52) * 8;
          x += (dx / (distance || 1)) * force;
          y += (dy / (distance || 1)) * force;
        }

        const shimmer = 0.82 + (Math.sin(wave * 1.7) + 1) * 0.09;
        context.globalAlpha = shimmer;
        context.fillStyle = pixel.color;
        context.beginPath();
        context.arc(offsetX + x * scale, offsetY + y * scale, pixel.radius * scale, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      if (!reducedMotion) {
        time += 0.018;
        frame = window.requestAnimationFrame(draw);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      pointer.x = event.clientX - bounds.left;
      pointer.y = event.clientY - bounds.top;
      if (reducedMotion) draw();
    };
    const onPointerLeave = () => {
      pointer.x = -1000;
      pointer.y = -1000;
      if (reducedMotion) draw();
    };

    resize();
    const observer = new ResizeObserver(() => {
      resize();
      if (reducedMotion) draw();
    });
    observer.observe(canvas);
    canvas.addEventListener("pointermove", onPointerMove, { passive: true });
    canvas.addEventListener("pointerleave", onPointerLeave, { passive: true });
    draw();

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="cd-moving-pixels" aria-hidden="true" />;
}
