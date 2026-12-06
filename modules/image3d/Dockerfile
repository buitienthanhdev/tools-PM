FROM nvidia/cuda:12.8.1-devel-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TORCH_CUDA_ARCH_LIST=12.0 \
    CMAKE_CUDA_ARCHITECTURES=120 \
    NATTEN_CUDA_ARCH=12.0 \
    NATTEN_N_WORKERS=4 \
    ATTN_BACKEND=sdpa \
    HF_HOME=/models/huggingface \
    TORCH_HOME=/models/torch \
    TRITON_CACHE_DIR=/models/triton \
    PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True

RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential \
        cmake \
        git \
        libgl1 \
        libglib2.0-0 \
        libgomp1 \
        libjpeg-dev \
        libxext6 \
        libxrender1 \
        ninja-build \
        python3.10 \
        python3.10-dev \
        python3-pip \
    && rm -rf /var/lib/apt/lists/*

RUN python3 -m pip install --upgrade pip setuptools wheel \
    && python3 -m pip install torch==2.7.1 torchvision==0.22.1 \
        --index-url https://download.pytorch.org/whl/cu128

ARG TRELLIS2_REVISION=75fbf0183001ed9876c8dbb35de6b68552ee08bd
ARG PIXAL3D_REVISION=f7cf38429b0bd264f1995f0f8743a88b1c728b94

RUN git init /opt/TRELLIS.2 \
    && git -C /opt/TRELLIS.2 remote add origin https://github.com/microsoft/TRELLIS.2.git \
    && git -C /opt/TRELLIS.2 fetch --depth 1 origin ${TRELLIS2_REVISION} \
    && git -C /opt/TRELLIS.2 checkout FETCH_HEAD \
    && git -C /opt/TRELLIS.2 submodule update --init --recursive \
    && git init /opt/Pixal3D \
    && git -C /opt/Pixal3D remote add origin https://github.com/TencentARC/Pixal3D.git \
    && git -C /opt/Pixal3D fetch --depth 1 origin ${PIXAL3D_REVISION} \
    && git -C /opt/Pixal3D checkout FETCH_HEAD

RUN python3 -m pip install \
        imageio imageio-ffmpeg tqdm easydict opencv-python-headless ninja \
        trimesh transformers gradio==6.0.1 tensorboard pandas lpips zstandard \
        pillow kornia timm \
        https://github.com/LDYang694/Storages/releases/download/20260430/utils3d-0.0.2-py3-none-any.whl

RUN python3 -m pip install natten==0.21.0 --no-build-isolation

RUN git clone --depth 1 --recursive https://github.com/JeffreyXiang/CuMesh.git /opt/CuMesh \
    && python3 -m pip install /opt/CuMesh --no-build-isolation \
    && git clone --depth 1 --recursive https://github.com/JeffreyXiang/FlexGEMM.git /opt/FlexGEMM \
    && python3 -m pip install /opt/FlexGEMM --no-build-isolation \
    && python3 -m pip install /opt/TRELLIS.2/o-voxel --no-build-isolation \
    && sed -i 's/^trimesh==4\.10\.1$/trimesh>=4.11/' /opt/Pixal3D/requirements.txt \
    && python3 -m pip install -r /opt/Pixal3D/requirements.txt

RUN git clone --depth 1 --branch v0.4.0 https://github.com/NVlabs/nvdiffrast.git /opt/nvdiffrast \
    && python3 -m pip install /opt/nvdiffrast --no-build-isolation

RUN python3 -m pip install fastapi uvicorn python-multipart einops \
    && useradd --create-home --uid 10001 image3d \
    && mkdir -p /models \
    && chown -R image3d:image3d /models /opt/TRELLIS.2 /opt/Pixal3D /opt/CuMesh /opt/FlexGEMM

WORKDIR /opt/Pixal3D
COPY service.py /opt/Pixal3D/image3d_service.py
COPY view_preprocess.py /opt/Pixal3D/image3d_view_preprocess.py
COPY quality.py /opt/Pixal3D/image3d_quality.py
COPY camera_rig.json /opt/Pixal3D/camera_rig.json

ENV PIXAL3D_REVISION=${PIXAL3D_REVISION} TRELLIS2_REVISION=${TRELLIS2_REVISION}

USER image3d
EXPOSE 8189
CMD ["python3", "-m", "uvicorn", "image3d_service:app", "--host", "0.0.0.0", "--port", "8189", "--workers", "1"]
