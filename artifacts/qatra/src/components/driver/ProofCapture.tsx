import { useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Camera, RotateCcw, PenLine, Trash2, CheckCircle } from "lucide-react";

interface ProofCaptureProps {
  onSubmit: (data: { photoUrl: string; signatureUrl?: string; notes?: string }) => void;
  isSubmitting: boolean;
}

export function ProofCapture({ onSubmit, isSubmitting }: ProofCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [sigHasContent, setSigHasContent] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [notes, setNotes] = useState("");

  async function startCamera() {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError("Camera not available. Enter a photo URL instead.");
    }
  }

  function capturePhoto() {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    setPhoto(canvas.toDataURL("image/jpeg", 0.85));
    stopCamera();
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  function retakePhoto() {
    setPhoto(null);
    startCamera();
  }

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleSigStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    setIsDrawing(true);
    const ctx = canvas.getContext("2d")!;
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }, []);

  const handleSigMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (!isDrawing || !sigCanvasRef.current) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas.getContext("2d")!;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1d4ed8";
    const pos = getPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setSigHasContent(true);
  }, [isDrawing]);

  const handleSigEnd = useCallback(() => setIsDrawing(false), []);

  function clearSignature() {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    setSigHasContent(false);
  }

  function handleSubmit() {
    if (!photo) return;
    const signatureUrl = sigHasContent ? sigCanvasRef.current?.toDataURL("image/png") : undefined;
    onSubmit({ photoUrl: photo, signatureUrl, notes: notes.trim() || undefined });
  }

  return (
    <div className="space-y-5">
      <div>
        <Label className="mb-2 block font-medium">Delivery Photo *</Label>
        {!photo && !cameraActive && (
          <div className="border-2 border-dashed rounded-xl p-8 text-center bg-muted/30">
            <Camera className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground mb-4">Take a photo to confirm delivery</p>
            <Button onClick={startCamera} type="button" data-testid="open-camera-btn">
              <Camera className="h-4 w-4 mr-2" />Open Camera
            </Button>
            {cameraError && (
              <p className="text-sm text-destructive mt-3">{cameraError}</p>
            )}
          </div>
        )}

        {cameraActive && (
          <div className="relative rounded-xl overflow-hidden bg-black">
            <video ref={videoRef} className="w-full max-h-72 object-cover" playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
            <div className="absolute bottom-4 inset-x-0 flex justify-center gap-3">
              <Button onClick={capturePhoto} type="button" size="lg" className="rounded-full px-8" data-testid="capture-btn">
                Capture
              </Button>
              <Button onClick={stopCamera} type="button" variant="outline" size="sm">
                Cancel
              </Button>
            </div>
          </div>
        )}

        {photo && (
          <div className="space-y-2">
            <div className="relative rounded-xl overflow-hidden border">
              <img src={photo} alt="Delivery proof" className="w-full max-h-64 object-cover" data-testid="proof-preview" />
            </div>
            <Button variant="outline" size="sm" onClick={retakePhoto} type="button" data-testid="retake-btn">
              <RotateCcw className="h-4 w-4 mr-1" />Retake
            </Button>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <Label className="font-medium flex items-center gap-1.5">
            <PenLine className="h-4 w-4" />Signature <span className="text-muted-foreground font-normal text-xs">(optional)</span>
          </Label>
          {sigHasContent && (
            <Button variant="ghost" size="sm" onClick={clearSignature} type="button">
              <Trash2 className="h-3.5 w-3.5 mr-1" />Clear
            </Button>
          )}
        </div>
        <canvas
          ref={sigCanvasRef}
          width={480}
          height={140}
          className="w-full rounded-xl border-2 border-dashed bg-white touch-none cursor-crosshair"
          style={{ touchAction: "none" }}
          onMouseDown={handleSigStart}
          onMouseMove={handleSigMove}
          onMouseUp={handleSigEnd}
          onMouseLeave={handleSigEnd}
          onTouchStart={handleSigStart}
          onTouchMove={handleSigMove}
          onTouchEnd={handleSigEnd}
          data-testid="signature-canvas"
        />
        <p className="text-xs text-muted-foreground mt-1">Draw your signature above</p>
      </div>

      <div>
        <Label htmlFor="notes" className="mb-2 block font-medium">Notes <span className="text-muted-foreground font-normal text-xs">(optional)</span></Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Any delivery notes…"
          rows={3}
          data-testid="proof-notes"
        />
      </div>

      <Button
        type="button"
        className="w-full"
        disabled={!photo || isSubmitting}
        onClick={handleSubmit}
        data-testid="submit-proof-btn"
      >
        <CheckCircle className="h-4 w-4 mr-2" />
        {isSubmitting ? "Submitting…" : "Submit Delivery Proof"}
      </Button>
    </div>
  );
}
