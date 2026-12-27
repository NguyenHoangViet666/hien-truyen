import Link from "next/link";
export default function NotFound() {
  return <main className="in pg"><h1>Không có trang này</h1><p className="lead">Truyện có thể đã được gỡ, hoặc đường dẫn bị sai.</p><Link className="b" href="/kho">Xem kho truyện</Link></main>;
}
