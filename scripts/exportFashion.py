"""Export a ViT-B/16 fashion classifier as a single-image ONNX graph."""
import hashlib
import sys
import json
from pathlib import Path
import numpy as np
import onnx
from onnx import helper as h, numpy_helper, TensorProto as T

if len(sys.argv) != 3:
    raise SystemExit("Usage: exportFashion.py model.safetensors output.onnx")
path = Path(sys.argv[1])
output = Path(sys.argv[2])
if output.suffix != ".onnx":
    raise SystemExit("Expected an .onnx output path")
with path.open("rb") as source:
    digest = hashlib.file_digest(source, "sha256").hexdigest()
if digest != "23a080e7e8acf4c1d4e7f178e05dbec278d9a1156545ebd583c53dcfcf2495d1":
    raise SystemExit("Expected the pinned weights listed in GARMENT-MODELS.txt")

with path.open("rb") as file:
    header = json.loads(file.read(int.from_bytes(file.read(8), "little")))
    offset = file.tell()
data = np.memmap(path, mode="r", offset=offset, dtype="uint8")
nodes = []
constants = []

def weights(key):
    item = header[key]
    start, end = item["data_offsets"]
    assert item["dtype"] == "F32"
    return data[start:end].view("<f4").reshape(item["shape"])

def const(value):
    name = f"tensor_{len(constants)}"
    constants.append(numpy_helper.from_array(np.asarray(value), name))
    return name

def op(operator, *inputs, name=None, **attrs):
    result = name or f"node_{len(nodes)}"
    nodes.append(h.make_node(operator, list(inputs), [result], **attrs))
    return result

def norm(x, key):
    return op("LayerNormalization", x, const(weights(key + ".weight")),
              const(weights(key + ".bias")), epsilon=1e-12)

def dense(x, key):
    w = weights(key + ".weight")
    n, k = w.shape
    if key == "classifier":
        y = op("MatMul", x, const(w.T))
    else:
        # One scale per 64 input weights. Store two 4-bit values per byte.
        block = 64
        blocks = w.reshape(n, -1, block)
        scales = np.maximum(np.abs(blocks).max(axis=-1) / 7, 1e-10)
        values = (np.rint(blocks / scales[..., None]) + 8).clip(0, 15).astype("uint8")
        packed = values[..., 0::2] | (values[..., 1::2] << 4)
        y = op("MatMulNBits", x, const(packed), const(scales.ravel()),
               domain="com.microsoft", block_size=block, bits=4, K=k, N=n)
    return op("Add", y, const(weights(key + ".bias")))

patch = "vit.embeddings.patch_embeddings.projection"
x = op("Conv", "pixel_values", const(weights(patch + ".weight")),
       const(weights(patch + ".bias")), strides=[16,16])
x = op("Transpose", op("Reshape", x, const([1, 768, 196])), perm=[0,2,1])
x = op("Concat", const(weights("vit.embeddings.cls_token")), x, axis=1)
x = op("Add", x, const(weights("vit.embeddings.position_embeddings")))
heads, tokens = const([1,197,12,64]), const([1,197,768])
scale = const(np.float32(0.125))
for i in range(12):
    root = f"vit.encoder.layer.{i}."
    normalized = norm(x, root + "layernorm_before")
    def project(kind, axes):
        z = dense(normalized, root + "attention.attention." + kind)
        return op("Transpose", op("Reshape", z, heads), perm=axes)
    q = project("query", [0,2,1,3])
    k = project("key", [0,2,3,1])
    v = project("value", [0,2,1,3])
    probs = op("Softmax", op("Mul", op("MatMul", q, k), scale), axis=-1)
    attended = op("Transpose", op("MatMul", probs, v), perm=[0,2,1,3])
    x = op("Add", x, dense(op("Reshape", attended, tokens), root + "attention.output.dense"))
    # Only the class token is consumed after the final attention layer.
    if i == 11:
        x = op("Gather", x, const([0]), axis=1)
    ff = dense(norm(x, root + "layernorm_after"), root + "intermediate.dense")
    x = op("Add", x, dense(op("Gelu", ff, domain="com.microsoft"), root + "output.dense"))

out = dense(norm(x, "vit.layernorm"), "classifier")
classes = weights("classifier.bias").size
op("Reshape", out, const([1, classes]), name="logits")
graph = h.make_graph(nodes, "fashion", [h.make_tensor_value_info("pixel_values", T.FLOAT, [1,3,224,224])],
                     [h.make_tensor_value_info("logits", T.FLOAT, [1,classes])], constants)
model = h.make_model(graph, opset_imports=[h.make_opsetid("", 17),h.make_opsetid("com.microsoft", 1)], ir_version=9)
onnx.checker.check_model(model)
onnx.save(model, output)
