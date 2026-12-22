"use client";

import { useEffect, useRef, useState } from "react";
import { Move, ZoomIn, ZoomOut } from "lucide-react";
import { ArcanoCard } from "@/components/ArcanoFrame";

interface AvatarCropModalProps {
    file: File;
    onCancel: () => void;
    onConfirm: (croppedFile: File) => Promise<void> | void;
    uploading?: boolean;
    errorMsg?: string | null;
}

const PREVIEW_SIZE = 260;
const OUTPUT_SIZE = 512;

/**
 * Modal leve com <canvas> nativo para enquadramento quadrado (1:1) com zoom e arrastar.
 */
export default function AvatarCropModal({
    file,
    onCancel,
    onConfirm,
    uploading = false,
    errorMsg = null,
}: AvatarCropModalProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
        active: false,
        startX: 0,
        startY: 0,
        origX: 0,
        origY: 0,
    });

    const [imgLoaded, setImgLoaded] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            imgRef.current = img;
            setZoom(1);
            setOffset({ x: 0, y: 0 });
            setImgLoaded(true);
        };
        img.src = objectUrl;

        return () => {
            URL.revokeObjectURL(objectUrl);
            imgRef.current = null;
        };
    }, [file]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const img = imgRef.current;
        if (!canvas || !img || !imgLoaded) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

        const baseScale = Math.max(PREVIEW_SIZE / img.width, PREVIEW_SIZE / img.height);
        const scale = baseScale * zoom;
        const drawW = img.width * scale;
        const drawH = img.height * scale;

        const maxOffsetX = Math.max(0, (drawW - PREVIEW_SIZE) / 2);
        const maxOffsetY = Math.max(0, (drawH - PREVIEW_SIZE) / 2);
        const clampedX = Math.max(-maxOffsetX, Math.min(maxOffsetX, offset.x));
        const clampedY = Math.max(-maxOffsetY, Math.min(maxOffsetY, offset.y));

        const x = (PREVIEW_SIZE - drawW) / 2 + clampedX;
        const y = (PREVIEW_SIZE - drawH) / 2 + clampedY;

        ctx.drawImage(img, x, y, drawW, drawH);
    }, [imgLoaded, zoom, offset]);

    function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: offset.x,
            origY: offset.y,
        };
    }

    function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
        if (!dragRef.current.active || !imgRef.current) return;

        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;

        const img = imgRef.current;
        const baseScale = Math.max(PREVIEW_SIZE / img.width, PREVIEW_SIZE / img.height);
        const scale = baseScale * zoom;
        const maxOffsetX = Math.max(0, (img.width * scale - PREVIEW_SIZE) / 2);
        const maxOffsetY = Math.max(0, (img.height * scale - PREVIEW_SIZE) / 2);

        setOffset({
            x: Math.max(-maxOffsetX, Math.min(maxOffsetX, dragRef.current.origX + dx)),
            y: Math.max(-maxOffsetY, Math.min(maxOffsetY, dragRef.current.origY + dy)),
        });
    }

    function handlePointerUp() {
        dragRef.current.active = false;
    }

    function handleConfirmCrop() {
        const img = imgRef.current;
        if (!img) return;

        const outCanvas = document.createElement("canvas");
        outCanvas.width = OUTPUT_SIZE;
        outCanvas.height = OUTPUT_SIZE;
        const ctx = outCanvas.getContext("2d");
        if (!ctx) return;

        const baseScale = Math.max(PREVIEW_SIZE / img.width, PREVIEW_SIZE / img.height);
        const previewScale = baseScale * zoom;
        const drawW = img.width * previewScale;
        const drawH = img.height * previewScale;

        const maxOffsetX = Math.max(0, (drawW - PREVIEW_SIZE) / 2);
        const maxOffsetY = Math.max(0, (drawH - PREVIEW_SIZE) / 2);
        const clampedX = Math.max(-maxOffsetX, Math.min(maxOffsetX, offset.x));
        const clampedY = Math.max(-maxOffsetY, Math.min(maxOffsetY, offset.y));

        const ratio = OUTPUT_SIZE / PREVIEW_SIZE;
        const outW = drawW * ratio;
        const outH = drawH * ratio;
        const outX = ((PREVIEW_SIZE - drawW) / 2 + clampedX) * ratio;
        const outY = ((PREVIEW_SIZE - drawH) / 2 + clampedY) * ratio;

        ctx.drawImage(img, outX, outY, outW, outH);

        outCanvas.toBlob(
            (blob) => {
                if (!blob) return;
                const croppedFile = new File([blob], "avatar.jpg", {
                    type: "image/jpeg",
                });
                onConfirm(croppedFile);
            },
            "image/jpeg",
            0.9
        );
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Recortar avatar"
            className="fixed inset-0 z-50 flex items-center justify-center bg-arcano-obsidian/85 backdrop-blur-sm p-4"
        >
            <ArcanoCard className="w-full max-w-sm p-5 sm:p-6 space-y-4">
                <div className="text-center space-y-1">
                    <h3 className="font-display text-2xl font-bold text-arcano-cream">
                        Ajustar Avatar
                    </h3>
                    <p className="inline-flex items-center gap-1.5 text-xs text-arcano-muted">
                        <Move className="h-3.5 w-3.5 text-arcano-gold" />
                        Arraste a imagem e ajuste o zoom (1:1)
                    </p>
                </div>

                <div className="flex justify-center">
                    <canvas
                        ref={canvasRef}
                        width={PREVIEW_SIZE}
                        height={PREVIEW_SIZE}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        className="touch-none cursor-grab active:cursor-grabbing rounded-2xl border-2 border-arcano-gold/70 bg-arcano-obsidian shadow-lg"
                    />
                </div>

                <div className="flex items-center gap-3">
                    <ZoomOut className="h-4 w-4 text-arcano-muted shrink-0" />
                    <input
                        type="range"
                        aria-label="Zoom do recorte"
                        min={1}
                        max={3}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full accent-arcano-purple"
                    />
                    <ZoomIn className="h-4 w-4 text-arcano-gold shrink-0" />
                </div>

                {errorMsg && (
                    <p className="rounded-xl border border-arcano-violet/60 bg-arcano-bark/70 px-3 py-2 text-xs text-arcano-cream">
                        {errorMsg}
                    </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                        type="button"
                        disabled={uploading}
                        onClick={onCancel}
                        className="min-h-[44px] flex-1 rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-sm font-semibold text-arcano-muted hover:text-arcano-cream disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={uploading || !imgLoaded}
                        onClick={handleConfirmCrop}
                        className="min-h-[44px] flex-1 rounded-xl bg-arcano-purple hover:bg-arcano-violet hover:shadow-[0_0_20px_rgba(147,51,234,0.45)] px-4 py-2 text-sm font-bold text-arcano-cream transition-all disabled:opacity-50"
                    >
                        {uploading ? "Enviando..." : "Confirmar recorte"}
                    </button>
                </div>
            </ArcanoCard>
        </div>
    );
}
