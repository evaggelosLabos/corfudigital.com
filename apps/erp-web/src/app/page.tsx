import { ErpWorkspace } from "@/components/ErpWorkspace";
import { ErpAuthGate } from "@/components/ErpAuthGate";

export default function Home() {
  return <ErpAuthGate><ErpWorkspace /></ErpAuthGate>;
}
