from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

BgRemovalMode = Literal["flood", "color"]
ExportPreset = Literal["standard", "exact", "cutting"]
ExportFormat = Literal["svg", "dxf", "pdf", "eps", "png"]


class PointModel(BaseModel):
    x: float
    y: float


class LineSegmentModel(BaseModel):
    type: Literal["L"] = "L"
    to: PointModel


class CubicSegmentModel(BaseModel):
    type: Literal["C"] = "C"
    cp1: PointModel
    cp2: PointModel
    to: PointModel


PathSegmentModel = LineSegmentModel | CubicSegmentModel


class VectorContourModel(BaseModel):
    start: PointModel
    segments: List[PathSegmentModel]
    closed: bool = True


class PaletteColorModel(BaseModel):
    id: int
    r: int
    g: int
    b: int
    hex: str
    pixelCount: int
    percentage: float
    isBackground: bool


class PaletteOverrideModel(BaseModel):
    hidden: Optional[bool] = None
    hex: Optional[str] = None
    mergedInto: Optional[int] = None


class VectorizeOptionsModel(BaseModel):
    autoColors: bool = True
    colorCount: int = Field(default=8, ge=2, le=32)
    speckleFilter: int = Field(default=8, ge=0, le=64)
    smoothing: int = Field(default=48, ge=0, le=100)
    cornerSharpness: int = Field(default=58, ge=0, le=100)
    pathPrecision: int = Field(default=68, ge=10, le=100)
    removeBackground: bool = False
    bgMode: BgRemovalMode = "flood"
    maxDimension: int = Field(default=520, ge=64, le=1280)
    antiGapStroke: float = Field(default=0.3, ge=0.0, le=1.0)
    preset: ExportPreset = "standard"


class VectorLayerModel(BaseModel):
    colorId: int
    hex: str
    originalHex: str
    isBackground: bool
    contours: List[VectorContourModel]
    pathData: str
    anchorCount: int
    segmentCount: int


class VectorStatsModel(BaseModel):
    shapes: int
    anchors: int
    segments: int
    colors: int
    durationMs: int
    svgBytes: int


class VectorizeResponse(BaseModel):
    jobId: str
    width: int
    height: int
    originalWidth: int
    originalHeight: int
    palette: List[PaletteColorModel]
    detectedBgId: int
    layers: List[VectorLayerModel]
    stats: VectorStatsModel
    svgString: str


class RetraceRequest(BaseModel):
    options: VectorizeOptionsModel = Field(default_factory=VectorizeOptionsModel)
    overrides: Dict[int, PaletteOverrideModel] = Field(default_factory=dict)


class ExportRequest(BaseModel):
    options: VectorizeOptionsModel = Field(default_factory=VectorizeOptionsModel)
    overrides: Dict[int, PaletteOverrideModel] = Field(default_factory=dict)
    preset: Optional[ExportPreset] = None
    pretty: bool = True
    pngScale: int = Field(default=2, ge=1, le=6)
    pngBgHex: Optional[str] = None
    filename: str = "vectorcraft"


class HealthResponse(BaseModel):
    status: str
    engine: str
    version: str
    cachedJobs: int
