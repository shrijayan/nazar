"""Embeds images with the exported .pte (CLIP) or PyTorch in batches (MobileCLIP 2)."""
import sys

import numpy as np
import torch

import config as C

BATCH = 64


class Embedder:
    def __init__(self):
        if C.MODEL_KEY == "clip_b32":
            from executorch.runtime import Runtime
            self._method = Runtime.get().load_program(str(C.MODEL)).load_method("forward")
            self._torch = None
        else:
            sys.path.insert(0, str(C.ROOT / "bakeoff"))
            import zoo
            build = zoo.registry()[f"{C.MODEL_KEY}@{C.INPUT_SIZE}"][0]
            self._device = "mps" if torch.backends.mps.is_available() else "cpu"
            self._torch = build().eval().to(self._device)

    def __call__(self, inputs):
        """inputs: list of 3xSxS float32 arrays, already normalised. Returns L2-normalised rows."""
        if not inputs:
            return np.zeros((0, 512), np.float32)
        if self._torch is None:
            rows = [self._method.execute([torch.from_numpy(x)[None]])[0][0].numpy() for x in inputs]
        else:
            rows = []
            with torch.no_grad():
                for i in range(0, len(inputs), BATCH):
                    x = torch.from_numpy(np.stack(inputs[i : i + BATCH])).to(self._device)
                    rows.extend(self._torch(x).float().cpu().numpy())
        v = np.asarray(rows, np.float32)
        return v / np.linalg.norm(v, axis=1, keepdims=True)
