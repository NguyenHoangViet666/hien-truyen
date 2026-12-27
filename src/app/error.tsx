"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="in pg"><h1>Trang này đang lỗi</h1><p className="lead">Máy chủ chưa trả lời được. Thử tải lại, nếu vẫn vậy thì chờ vài phút.</p><button className="b" onClick={reset}>Tải lại</button></main>;
}
