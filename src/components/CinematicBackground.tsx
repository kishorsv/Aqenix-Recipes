import React, { useEffect, useRef } from 'react';

type ParticleType = 
  | 'basil' 
  | 'rosemary' 
  | 'thyme' 
  | 'pepper' 
  | 'cinnamon' 
  | 'silver' 
  | 'smoke';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  opacity: number;
  life: number;
  maxLife: number;
  type: ParticleType;
  sparklePhase?: number;
}

export const CinematicBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    let mouseX = width / 2;
    let mouseY = height / 2;
    let targetMouseX = width / 2;
    let targetMouseY = height / 2;

    const handleMouseMove = (e: MouseEvent) => {
      targetMouseX = e.clientX;
      targetMouseY = e.clientY;
    };

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('resize', handleResize);

    const particleCount = 65;
    const particles: Particle[] = [];

    const createParticle = (isInitial = false): Particle => {
      // Spawn in outer 35% margin to leave center pristine for UI
      const spawnSide = Math.floor(Math.random() * 4);
      let x = 0;
      let y = 0;

      if (spawnSide === 0) { // Top edge
        x = Math.random() * width;
        y = Math.random() * (height * 0.35);
      } else if (spawnSide === 1) { // Bottom edge
        x = Math.random() * width;
        y = height * 0.65 + Math.random() * (height * 0.35);
      } else if (spawnSide === 2) { // Left edge
        x = Math.random() * (width * 0.35);
        y = Math.random() * height;
      } else { // Right edge
        x = width * 0.65 + Math.random() * (width * 0.35);
        y = Math.random() * height;
      }

      const types: ParticleType[] = ['basil', 'rosemary', 'thyme', 'pepper', 'cinnamon', 'silver', 'smoke'];
      const type = types[Math.floor(Math.random() * types.length)];
      const maxLife = 350 + Math.random() * 450;

      let size = 3;
      if (type === 'basil') size = 7 + Math.random() * 7;
      else if (type === 'rosemary') size = 9 + Math.random() * 8;
      else if (type === 'thyme') size = 5 + Math.random() * 4;
      else if (type === 'pepper') size = 1.5 + Math.random() * 2.5;
      else if (type === 'cinnamon') size = 1 + Math.random() * 2;
      else if (type === 'silver') size = 2 + Math.random() * 3;
      else if (type === 'smoke') size = 25 + Math.random() * 35;

      return {
        x: isInitial ? Math.random() * width : x,
        y: isInitial ? Math.random() * height : y,
        vx: (Math.random() - 0.5) * 0.3,
        vy: type === 'smoke' ? -0.2 - Math.random() * 0.3 : -0.1 - Math.random() * 0.25,
        size,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.012,
        opacity: type === 'silver' ? 0.3 + Math.random() * 0.5 : Math.random() * 0.35 + 0.15,
        life: isInitial ? Math.random() * maxLife : 0,
        maxLife,
        type,
        sparklePhase: Math.random() * Math.PI * 2,
      };
    };

    for (let i = 0; i < particleCount; i++) {
      particles.push(createParticle(true));
    }

    let time = 0;

    const render = () => {
      time += 0.006;

      // Inertia mouse parallax
      mouseX += (targetMouseX - mouseX) * 0.025;
      mouseY += (targetMouseY - mouseY) * 0.025;
      const parallaxX = (mouseX - width / 2) * 0.015;
      const parallaxY = (mouseY - height / 2) * 0.015;

      // Base Canvas - Pure Studio White (#FAFAFA)
      ctx.fillStyle = '#FAFAFA';
      ctx.fillRect(0, 0, width, height);

      // Subtle center light breathing glow
      const breath = Math.sin(time * 0.6) * 0.03 + 0.06;
      const centerGlow = ctx.createRadialGradient(
        width / 2 + parallaxX,
        height / 2 + parallaxY,
        80,
        width / 2 + parallaxX,
        height / 2 + parallaxY,
        Math.max(width, height) * 0.65
      );
      centerGlow.addColorStop(0, `rgba(255, 255, 255, ${0.95 + breath})`);
      centerGlow.addColorStop(0.5, 'rgba(248, 248, 246, 0.85)');
      centerGlow.addColorStop(1, 'rgba(238, 238, 233, 0.95)');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, width, height);

      // --- LAYER 1: Sumi-e Ink Clouds & Soft Silk Waves ---
      ctx.save();
      ctx.translate(parallaxX * 0.4, parallaxY * 0.4);

      // Ink Cloud 1 (Top Left)
      const tlCloudGlow = ctx.createRadialGradient(
        width * 0.08 + Math.sin(time * 0.4) * 20,
        height * 0.08 + Math.cos(time * 0.3) * 20,
        10,
        width * 0.08,
        height * 0.08,
        width * 0.4
      );
      tlCloudGlow.addColorStop(0, 'rgba(15, 15, 15, 0.12)');
      tlCloudGlow.addColorStop(0.5, 'rgba(25, 24, 23, 0.04)');
      tlCloudGlow.addColorStop(1, 'rgba(15, 15, 15, 0)');
      ctx.fillStyle = tlCloudGlow;
      ctx.beginPath();
      ctx.arc(width * 0.08, height * 0.08, width * 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Ink Cloud 2 (Bottom Right)
      const brCloudGlow = ctx.createRadialGradient(
        width * 0.92 + Math.cos(time * 0.5) * 25,
        height * 0.92 + Math.sin(time * 0.4) * 20,
        15,
        width * 0.92,
        height * 0.92,
        width * 0.45
      );
      brCloudGlow.addColorStop(0, 'rgba(18, 18, 18, 0.14)');
      brCloudGlow.addColorStop(0.6, 'rgba(30, 28, 26, 0.04)');
      brCloudGlow.addColorStop(1, 'rgba(18, 18, 18, 0)');
      ctx.fillStyle = brCloudGlow;
      ctx.beginPath();
      ctx.arc(width * 0.92, height * 0.92, width * 0.45, 0, Math.PI * 2);
      ctx.fill();

      // --- SILK WAVE RIBBON 1 (Top-Left Flow) ---
      ctx.beginPath();
      ctx.moveTo(-80, -80);
      const s1X1 = width * 0.38 + Math.sin(time + 0.5) * 35;
      const s1Y1 = height * 0.12 + Math.cos(time * 0.7) * 25;
      const s1X2 = width * 0.18 + Math.cos(time * 0.8) * 30;
      const s1Y2 = height * 0.45 + Math.sin(time * 0.6) * 35;
      ctx.bezierCurveTo(s1X1, s1Y1, s1X2, s1Y2, -80, height * 0.55);
      ctx.closePath();
      const s1Grad = ctx.createLinearGradient(0, 0, width * 0.35, height * 0.35);
      s1Grad.addColorStop(0, 'rgba(15, 15, 15, 0.13)');
      s1Grad.addColorStop(0.5, 'rgba(30, 30, 28, 0.05)');
      s1Grad.addColorStop(1, 'rgba(15, 15, 15, 0)');
      ctx.fillStyle = s1Grad;
      ctx.fill();

      // Metallic Silver Highlight Rim on Silk 1
      ctx.beginPath();
      ctx.moveTo(-80, -80);
      ctx.bezierCurveTo(s1X1, s1Y1, s1X2, s1Y2, -80, height * 0.55);
      ctx.strokeStyle = 'rgba(212, 212, 216, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // --- SILK WAVE RIBBON 2 (Bottom-Right Flow) ---
      ctx.beginPath();
      ctx.moveTo(width + 80, height + 80);
      const s2X1 = width * 0.62 + Math.cos(time * 0.7) * 40;
      const s2Y1 = height * 0.88 + Math.sin(time * 0.5) * 30;
      const s2X2 = width * 0.82 + Math.sin(time * 0.6) * 30;
      const s2Y2 = height * 0.55 + Math.cos(time * 0.8) * 35;
      ctx.bezierCurveTo(s2X1, s2Y1, s2X2, s2Y2, width + 80, height * 0.42);
      ctx.closePath();
      const s2Grad = ctx.createLinearGradient(width, height, width * 0.65, height * 0.65);
      s2Grad.addColorStop(0, 'rgba(18, 18, 18, 0.15)');
      s2Grad.addColorStop(0.6, 'rgba(35, 33, 30, 0.04)');
      s2Grad.addColorStop(1, 'rgba(18, 18, 18, 0)');
      ctx.fillStyle = s2Grad;
      ctx.fill();

      // Metallic Silver Edge Highlight on Silk 2
      ctx.beginPath();
      ctx.moveTo(width + 80, height + 80);
      ctx.bezierCurveTo(s2X1, s2Y1, s2X2, s2Y2, width + 80, height * 0.42);
      ctx.strokeStyle = 'rgba(228, 228, 231, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Sumi-e Delicate Filament Stroke (Top Right)
      ctx.beginPath();
      ctx.moveTo(width * 0.68, -30);
      ctx.bezierCurveTo(
        width * 0.82 + Math.sin(time * 0.5) * 20,
        height * 0.15 + Math.cos(time * 0.4) * 15,
        width * 0.94,
        height * 0.28 + Math.sin(time * 0.6) * 20,
        width + 30,
        height * 0.38
      );
      ctx.strokeStyle = 'rgba(25, 25, 25, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();

      // --- LAYER 2: Floating Culinary & Metallic Particles ---
      particles.forEach((p, index) => {
        p.life += 1;
        p.x += p.vx + Math.sin(time + p.y * 0.004) * 0.25;
        p.y += p.vy;
        p.rotation += p.vRot;
        if (p.sparklePhase !== undefined) p.sparklePhase += 0.04;

        // Life fade calculations
        const lifeRatio = p.life / p.maxLife;
        let currentOpacity = p.opacity;
        if (lifeRatio < 0.2) {
          currentOpacity = p.opacity * (lifeRatio / 0.2);
        } else if (lifeRatio > 0.8) {
          currentOpacity = p.opacity * ((1 - lifeRatio) / 0.2);
        }

        // Soften particles approaching center
        const dxCenter = p.x - width / 2;
        const dyCenter = p.y - height / 2;
        const distFromCenter = Math.sqrt(dxCenter * dxCenter + dyCenter * dyCenter);
        const minCenterRadius = Math.min(width, height) * 0.25;
        if (distFromCenter < minCenterRadius) {
          currentOpacity *= (distFromCenter / minCenterRadius);
        }

        if (p.life >= p.maxLife || p.y < -40 || p.x < -40 || p.x > width + 40) {
          particles[index] = createParticle(false);
          return;
        }

        ctx.save();
        ctx.translate(p.x + parallaxX * (p.size * 0.12), p.y + parallaxY * (p.size * 0.12));
        ctx.rotate(p.rotation);

        if (p.type === 'basil') {
          // Curved Basil Leaf Silhouette
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.bezierCurveTo(p.size * 0.8, -p.size * 0.4, p.size * 0.7, p.size * 0.6, 0, p.size);
          ctx.bezierCurveTo(-p.size * 0.7, p.size * 0.6, -p.size * 0.8, -p.size * 0.4, 0, -p.size);
          ctx.fillStyle = `rgba(18, 18, 18, ${currentOpacity * 0.35})`;
          ctx.fill();
          // Leaf midrib line
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.8);
          ctx.lineTo(0, p.size * 0.8);
          ctx.strokeStyle = `rgba(220, 220, 220, ${currentOpacity * 0.25})`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        } else if (p.type === 'rosemary') {
          // Rosemary Slender Needle
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.18, 0, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(20, 20, 20, ${currentOpacity * 0.4})`;
          ctx.fill();
          // Stem highlight
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.8, 0);
          ctx.lineTo(p.size * 0.8, 0);
          ctx.strokeStyle = `rgba(200, 200, 200, ${currentOpacity * 0.2})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        } else if (p.type === 'thyme') {
          // Thyme Paired Petite Leaf
          ctx.beginPath();
          ctx.ellipse(-p.size * 0.4, 0, p.size * 0.5, p.size * 0.3, 0.3, 0, Math.PI * 2);
          ctx.ellipse(p.size * 0.4, 0, p.size * 0.5, p.size * 0.3, -0.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(15, 15, 15, ${currentOpacity * 0.35})`;
          ctx.fill();
        } else if (p.type === 'pepper') {
          // Coarse Cracked Black Pepper Grain
          ctx.beginPath();
          ctx.rect(-p.size / 2, -p.size / 2, p.size, p.size);
          ctx.fillStyle = `rgba(10, 10, 10, ${currentOpacity * 0.5})`;
          ctx.fill();
        } else if (p.type === 'cinnamon') {
          // Fine Cinnamon Dust Spec
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(35, 30, 25, ${currentOpacity * 0.4})`;
          ctx.fill();
        } else if (p.type === 'silver') {
          // Sparkle Metallic Silver Particle
          const sparkle = Math.sin(p.sparklePhase || 0) * 0.4 + 0.6;
          const sOpacity = currentOpacity * sparkle;
          // Four-point star
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 1.5);
          ctx.lineTo(p.size * 0.3, -p.size * 0.3);
          ctx.lineTo(p.size * 1.5, 0);
          ctx.lineTo(p.size * 0.3, p.size * 0.3);
          ctx.lineTo(0, p.size * 1.5);
          ctx.lineTo(-p.size * 0.3, p.size * 0.3);
          ctx.lineTo(-p.size * 1.5, 0);
          ctx.lineTo(-p.size * 0.3, -p.size * 0.3);
          ctx.closePath();
          ctx.fillStyle = `rgba(240, 240, 245, ${sOpacity})`;
          ctx.fill();
        } else if (p.type === 'smoke') {
          // Gourmet Steam/Smoke Tendril
          const smokeGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
          smokeGrad.addColorStop(0, `rgba(160, 160, 160, ${currentOpacity * 0.12})`);
          smokeGrad.addColorStop(0.5, `rgba(210, 210, 210, ${currentOpacity * 0.05})`);
          smokeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = smokeGrad;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      });

      // Subtle Outer Vignette Frame keeping Center Spotless
      const vignette = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.38,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.88
      );
      vignette.addColorStop(0, 'rgba(250, 250, 250, 0)');
      vignette.addColorStop(1, 'rgba(215, 215, 210, 0.28)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none bg-[#FAFAFA]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
};
