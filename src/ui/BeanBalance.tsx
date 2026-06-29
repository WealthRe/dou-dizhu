import { Coins } from "lucide-react";

export function BeanBalance({ beans }: { beans: number }) {
  return (
    <span className="bean-balance">
      <Coins size={16} />
      {beans.toLocaleString()}
    </span>
  );
}
