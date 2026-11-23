type Props = {
  children: React.ReactNode;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  onClick?: () => void;
};

export default function Button({
  children,
  variant = "primary",
  disabled = false,
  onClick,
}: Props) {
  const base = "rounded-lg px-5 py-3 text-sm font-semibold";
  const styles = disabled
    ? "cursor-not-allowed bg-gray-200 text-gray-500"
    : variant === "primary"
    ? "bg-blue-700 text-white hover:bg-blue-800"
    : "border border-blue-700 bg-white text-blue-700 hover:bg-blue-50";

  return (
    <button
      className={`${base} ${styles}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}