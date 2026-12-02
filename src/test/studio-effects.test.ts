import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  createInitialBackgroundSettings,
  drawCameraWithEffects,
  drawLowerThirdOverlay,
  persistDefaultBackgroundSettings,
  PRESET_BACKGROUNDS,
  type BackgroundSettings,
  type NameOverlaySettings,
} from "@/lib/studio-effects";

function createMockCanvasContext() {
  const fillTextCalls: { text: string; x: number; y: number }[] = [];
  const drawImageCalls: unknown[][] = [];
  const filtersUsed: string[] = [];
  let currentFilter = "none";

  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textBaseline: "top",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetY: 0,
    globalCompositeOperation: "source-over",
    get filter() {
      return currentFilter;
    },
    set filter(val: string) {
      currentFilter = val;
      filtersUsed.push(val);
    },
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    roundRect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
    createLinearGradient: vi.fn(() => ({
      addColorStop: vi.fn(),
    })),
    fillText: vi.fn((text: string, x: number, y: number) => {
      fillTextCalls.push({ text, x, y });
    }),
    drawImage: vi.fn((...args: unknown[]) => {
      drawImageCalls.push(args);
    }),
  } as unknown as CanvasRenderingContext2D;

  return { ctx, fillTextCalls, drawImageCalls, filtersUsed };
}

describe("Studio Effects — Video Background & Presenter Name Overlay", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("provides CORS-safe built-in preset backgrounds", () => {
    expect(PRESET_BACKGROUNDS.length).toBeGreaterThanOrEqual(4);
    for (const preset of PRESET_BACKGROUNDS) {
      expect(preset.dataUrl.startsWith("data:image/svg+xml")).toBe(true);
    }
  });

  it("persists and restores default background settings automatically", () => {
    const initial = createInitialBackgroundSettings();
    expect(initial.defaultMode).toBe("default");
    expect(initial.mode).toBe("default");

    const updated: BackgroundSettings = {
      ...initial,
      mode: "preset",
      presetId: "modern-office",
      defaultMode: "preset",
      defaultPresetId: "modern-office",
    };
    persistDefaultBackgroundSettings(updated);

    const reloaded = createInitialBackgroundSettings();
    expect(reloaded.defaultMode).toBe("preset");
    expect(reloaded.defaultPresetId).toBe("modern-office");
    expect(reloaded.mode).toBe("preset");
  });

  it("renders Presenter Name Overlay onto exported canvas for all styles and skips when disabled", () => {
    const styles: NameOverlaySettings["style"][] = [
      "glass-pill",
      "accent-bar",
      "minimal",
      "gradient",
    ];

    for (const style of styles) {
      const { ctx, fillTextCalls } = createMockCanvasContext();
      drawLowerThirdOverlay(ctx, 1920, 1080, {
        enabled: true,
        name: "Alex Morgan",
        subtitle: "Product Lead",
        style,
      });

      expect(fillTextCalls.some((c) => c.text === "Alex Morgan")).toBe(true);
      expect(fillTextCalls.some((c) => c.text === "Product Lead")).toBe(true);
    }

    const disabledMock = createMockCanvasContext();
    drawLowerThirdOverlay(disabledMock.ctx, 1920, 1080, {
      enabled: false,
      name: "Alex Morgan",
      subtitle: "Product Lead",
      style: "glass-pill",
    });
    expect(disabledMock.fillTextCalls.length).toBe(0);
  });

  it("applies background blur and background replacement onto the compositor canvas", () => {
    const mockCamVid = {
      videoWidth: 1280,
      videoHeight: 720,
      readyState: 4,
    } as unknown as HTMLVideoElement;

    // 1. Original mode: single direct drawImage, no blur
    const orig = createMockCanvasContext();
    drawCameraWithEffects(
      orig.ctx,
      mockCamVid,
      0,
      0,
      1280,
      720,
      {
        mode: "original",
        presetId: "glacier-studio",
        blurPx: 14,
        defaultMode: "default",
        defaultPresetId: "glacier-studio",
      },
      null,
      null,
      0,
    );
    expect(orig.drawImageCalls.length).toBe(1);
    expect(orig.filtersUsed.length).toBe(0);

    // 2. Blur mode: applies CSS canvas filter blur + foreground layer
    const blurMock = createMockCanvasContext();
    drawCameraWithEffects(
      blurMock.ctx,
      mockCamVid,
      0,
      0,
      1280,
      720,
      {
        mode: "blur",
        presetId: "glacier-studio",
        blurPx: 18,
        defaultMode: "blur",
        defaultPresetId: "glacier-studio",
      },
      null,
      null,
      0,
    );
    expect(blurMock.filtersUsed).toContain("blur(18px)");
    expect(blurMock.drawImageCalls.length).toBe(2);

    // 3. Custom / Preset image replacement: draws replacement image + foreground cutout
    const mockBgImg = {
      complete: true,
      naturalWidth: 1920,
      naturalHeight: 1080,
    } as unknown as HTMLImageElement;
    const replaceMock = createMockCanvasContext();
    drawCameraWithEffects(
      replaceMock.ctx,
      mockCamVid,
      0,
      0,
      1280,
      720,
      {
        mode: "custom",
        presetId: "glacier-studio",
        customImageUrl: "data:image/png;base64,AAAA",
        blurPx: 14,
        defaultMode: "default",
        defaultPresetId: "glacier-studio",
      },
      mockBgImg,
      null,
      0,
    );
    // First drawImage draws the custom background, second draws the foreground person
    expect(replaceMock.drawImageCalls.length).toBe(2);
    expect(replaceMock.drawImageCalls[0]?.[0]).toBe(mockBgImg);
    expect(replaceMock.drawImageCalls[1]?.[0]).toBe(mockCamVid);
  });
});
