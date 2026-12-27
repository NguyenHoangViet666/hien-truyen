"use client";
import { useActionState } from "react";
import { changePassword, closeOthers, saveProfile, type State } from "@/app/actions";
import { Act } from "./client";

const Said = ({ s }: { s: State }) => s.error ? <p className="err" role="alert">{s.error}</p> : s.ok ? <p className="okm" role="status">{s.ok}</p> : null;

export function ProfileForm({ name, bio }: { name: string; bio: string }) {
  const [s, act, busy] = useActionState<State, FormData>(saveProfile, {});
  return (
    <form className="f" action={act}>
      <div><label htmlFor="ten">Tên hiển thị</label><input id="ten" name="name" maxLength={60} required autoComplete="nickname" defaultValue={s.values?.name ?? name} key={`t${s.values?.name ?? name}`} /></div>
      <div><label htmlFor="bio">Giới thiệu</label><textarea id="bio" name="bio" rows={3} maxLength={300} defaultValue={s.values?.bio ?? bio} key={`b${s.values?.bio ?? bio}`} /><p className="hint">Hiện ở trang tác giả khi bạn có truyện đã đăng.</p></div>
      <Said s={s} /><div><button className="b" disabled={busy}>Lưu hồ sơ</button></div>
    </form>
  );
}
export function PasswordForm() {
  const [s, act, busy] = useActionState<State, FormData>(changePassword, {});
  return (
    <form className="f" action={act}>
      <div><label htmlFor="cu">Mật khẩu hiện tại</label><input id="cu" name="current" type="password" autoComplete="current-password" required /></div>
      <div><label htmlFor="moi">Mật khẩu mới</label><input id="moi" name="next" type="password" autoComplete="new-password" minLength={8} required /><p className="hint">Ít nhất 8 ký tự. Đổi xong thì các máy khác phải đăng nhập lại.</p></div>
      <Said s={s} /><div><button className="b" disabled={busy}>Đổi mật khẩu</button></div>
    </form>
  );
}
export const CloseOthers = () => <Act run={closeOthers}>Đăng xuất các máy khác</Act>;
