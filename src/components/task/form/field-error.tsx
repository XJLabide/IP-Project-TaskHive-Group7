export function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <span
      className="block text-xs font-medium text-[#a01a26] dark:text-[#F04452]"
      id={id}
    >
      {message}
    </span>
  );
}
