from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass
from threading import Lock
from typing import Optional
import uuid

from app.engine.quantize import QuantizedGrid


@dataclass
class CachedJob:
    job_id: str
    grid: QuantizedGrid
    quantize_ms: float


class JobStore:
    """Thread-safe bounded LRU cache for quantized pixel label grids so
    re-traces (curve, corner, palette, and BG tweaks) and exports run in milliseconds."""

    def __init__(self, max_items: int = 32) -> None:
        self._max_items = max_items
        self._lock = Lock()
        self._items: OrderedDict[str, CachedJob] = OrderedDict()

    def put(self, grid: QuantizedGrid, quantize_ms: float) -> str:
        job_id = uuid.uuid4().hex[:12]
        with self._lock:
            self._items[job_id] = CachedJob(job_id=job_id, grid=grid, quantize_ms=quantize_ms)
            self._items.move_to_end(job_id)
            while len(self._items) > self._max_items:
                self._items.popitem(last=False)
        return job_id

    def get(self, job_id: str) -> Optional[CachedJob]:
        with self._lock:
            item = self._items.get(job_id)
            if item is not None:
                self._items.move_to_end(job_id)
            return item

    def count(self) -> int:
        with self._lock:
            return len(self._items)
