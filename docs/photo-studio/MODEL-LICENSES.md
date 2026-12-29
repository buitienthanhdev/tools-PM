# Photo Studio: model và thư viện đang dùng

Mọi file nằm ở `static/vendor/mediapipe/`, phục vụ từ máy chủ Sonxit và chỉ tải khi người dùng mở thẻ khuôn mặt. Suy luận chạy trong trình duyệt bằng CPU (WASM).

| File | Nguồn | License | SHA-256 |
| --- | --- | --- | --- |
| `vision_bundle.js` | npm `@mediapipe/tasks-vision` 0.10.21 (đổi tên từ `.mjs`, bỏ dòng sourceMappingURL) | Apache-2.0 | `66ef08da4127b24244e07db2c4cbe7e482089511f1943c43a4d711bfc3ad3708` |
| `vision_wasm_internal.js` | cùng gói | Apache-2.0 | `4a97e2520ba506c680ecd6ba6acfb146888afa0e2746d57f205352bc6ebb82eb` |
| `vision_wasm_internal.wasm` | cùng gói | Apache-2.0 | `f00ec4731faa23b3e714d00e88d4d10e2df5c0a427d3a2b4ae6e3526fdd14ef7` |
| `face_landmarker.task` | storage.googleapis.com/mediapipe-models, float16/1 | Apache-2.0 | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` |
| `selfie_multiclass_256x256.tflite` | storage.googleapis.com/mediapipe-models, float32/1 | Apache-2.0 | `c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0` |

## Dữ liệu huấn luyện, theo model card của Google

- BlazeFace (nằm trong `face_landmarker.task`): ảnh có sự đồng ý của người trong ảnh, chụp từ ứng dụng AR di động.
- Selfie Multiclass: card chỉ ghi hàng nghìn mẫu người dùng đa dạng, **không nêu chi tiết nguồn ảnh**. Card cũng ghi độ chính xác thấp hơn ở nhóm da tối nhất (IoU 68 so với 77).
- Face Mesh V2: license Apache-2.0; không dành cho mặt quay quá 80° hoặc bị che quá nửa.

## Không nâng phiên bản tuỳ tiện

`tasks-vision` 1.5.0 gửi số liệu sử dụng về Google (`odml.pa.googleapis.com`). Bản 0.10.21 không có đoạn mã này, và `test_skin_edit_stays_inside_the_mask` kiểm tra trang không gọi ra ngoài.

## Model chạy trên máy chủ (thẻ AI)

Dùng chung kho với `/Image`; nguồn, SHA-256 và license nằm ở `modules/image_ai/model_store.py` và `modules/image_ai/MODEL-LICENSES.md`: BiRefNet Lite (MIT), LaMa (Apache-2.0), SCUNet (Apache-2.0), NAFNet (MIT), Real-ESRGAN (BSD-3-Clause).
**Chưa xác minh:** điều khoản của dữ liệu huấn luyện từng model. Cần làm trước khi bán dịch vụ dựa trên các công cụ này.

Không dùng trong Photo Studio: CodeFormer, SHMT, GFPGAN, weights huấn luyện từ CelebAMask-HQ.
