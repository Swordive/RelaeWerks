export const displayName = (user) => user?.full_name || user?.employee?.full_name || user?.email?.split("@")[0] || "?";

export default function Avatar({ user, size = 34 }) {
  return <span className="av" style={{ width: size, height: size, fontSize: size * 0.42 }}>{user?.avatar ? <img src={user.avatar} alt="" /> : displayName(user).charAt(0).toUpperCase()}</span>;
}
