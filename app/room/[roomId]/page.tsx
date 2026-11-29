import { RoomWorkspace } from "@/components/RoomWorkspace";

interface RoomPageProps {
  params: {
    roomId: string;
  };
}

export default function RoomPage({ params }: RoomPageProps) {
  return <RoomWorkspace roomId={params.roomId} />;
}
