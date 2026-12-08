import React, { useRef, useState, useEffect } from 'react';
import { PenTool, RotateCcw, CheckCircle2 } from 'lucide-react';

interface AssinaturaDigitalPadProps {
  titulo?: string;
  subtitulo?: string;
  valorInicial?: string | null;
  onChange: (dataUrl: string | null) => void;
  altura?: number;
}

export const AssinaturaDigitalPad: React.FC<AssinaturaDigitalPadProps> = ({
  titulo = 'Assinatura Digital do Cliente',
  subtitulo = 'Assine com o dedo (celular/tablet) ou mouse no quadro abaixo',
  valorInicial = null,
  onChange,
  altura = 140,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [desenhando, setDesenhando] = useState(false);
  const [possuiAssinatura, setPossuiAssinatura] = useState(Boolean(valorInicial));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (valorInicial) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPossuiAssinatura(true);
      };
      img.src = valorInicial;
    }
  }, []);

  const obterCoordenadas = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    if ('touches' in e && e.touches.length > 0) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    const mouseEvent = e as React.MouseEvent<HTMLCanvasElement>;
    return {
      x: (mouseEvent.clientX - rect.left) * scaleX,
      y: (mouseEvent.clientY - rect.top) * scaleY,
    };
  };

  const iniciarTraco = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if ('touches' in e) {
      e.preventDefault();
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { x, y } = obterCoordenadas(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDesenhando(true);
  };

  const moverTraco = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!desenhando) return;
    if ('touches' in e) {
      e.preventDefault();
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { x, y } = obterCoordenadas(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setPossuiAssinatura(true);
  };

  const finalizarTraco = () => {
    if (!desenhando) return;
    setDesenhando(false);
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const limpar = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setPossuiAssinatura(false);
    onChange(null);
  };

  return (
    <div
      style={{
        background: 'var(--bg-subtle)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-sm)',
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <PenTool size={14} color="var(--primary)" /> {titulo}
            {possuiAssinatura && (
              <span className="badge badge-green" style={{ fontSize: '0.66rem', padding: '1px 6px' }}>
                <CheckCircle2 size={10} /> Assinado
              </span>
            )}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{subtitulo}</div>
        </div>

        <button
          type="button"
          onClick={limpar}
          className="btn btn-secondary"
          style={{ padding: '4px 10px', fontSize: '0.72rem' }}
        >
          <RotateCcw size={12} /> Limpar
        </button>
      </div>

      <div
        style={{
          border: '1.5px dashed rgba(14, 165, 233, 0.45)',
          borderRadius: '8px',
          overflow: 'hidden',
          background: '#ffffff',
          position: 'relative',
          touchAction: 'none',
        }}
      >
        <canvas
          ref={canvasRef}
          width={620}
          height={altura}
          onMouseDown={iniciarTraco}
          onMouseMove={moverTraco}
          onMouseUp={finalizarTraco}
          onMouseLeave={finalizarTraco}
          onTouchStart={iniciarTraco}
          onTouchMove={moverTraco}
          onTouchEnd={finalizarTraco}
          style={{
            width: '100%',
            height: `${altura}px`,
            display: 'block',
            cursor: 'crosshair',
          }}
        />
        {!possuiAssinatura && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              fontSize: '0.8rem',
              fontStyle: 'italic',
            }}
          >
            Assine aqui na linha...
          </div>
        )}
      </div>
    </div>
  );
};
