// components/dashboard_view/hod/ManageClassroom.tsx
"use client";

import { useState, useEffect } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { Plus, Trash2, Building2 } from "lucide-react";

interface Classroom {
  id: string;
  room_number: string;
  block: string;
  floor: number;
  device_id?: string;
}

const ManageClassroom = ({ deptId }: { deptId: string }) => {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [newRoom, setNewRoom] = useState({ block: "", room_number: "", floor: 1, device_id: "" });
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [deviceDrafts, setDeviceDrafts] = useState<Record<string, string>>({});
  const [savingDeviceIds, setSavingDeviceIds] = useState<Set<string>>(new Set());

  const fetchClassrooms = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        const list = data.classrooms || [];
        setClassrooms(list);
        setDeviceDrafts(Object.fromEntries(list.map((room: Classroom) => [room.id, room.device_id || ""])));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClassrooms();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoom.block || !newRoom.room_number) return;

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...newRoom, dept_id: deptId })
      });
      if (res.ok) {
        setNewRoom({ block: "", room_number: "", floor: 1, device_id: "" });
        fetchClassrooms();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to add classroom");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveDeviceId = async (room: Classroom) => {
    setSavingDeviceIds(prev => new Set(prev).add(room.id));
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms/${room.id}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          room_number: room.room_number,
          block: room.block,
          floor: room.floor || 1,
          device_id: (deviceDrafts[room.id] || "").trim(),
        }),
      });
      if (res.ok) {
        fetchClassrooms();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save device ID");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to save device ID");
    } finally {
      setSavingDeviceIds(prev => {
        const next = new Set(prev);
        next.delete(room.id);
        return next;
      });
    }
  };

  const handleDeleteClassroom = async (id: string, roomNumber: string) => {
    if (!window.confirm(`Are you sure you want to delete room "${roomNumber}"?`)) return;
    setDeletingIds(prev => new Set(prev).add(id));
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        fetchClassrooms();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to delete classroom");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleDeleteBlock = async (blockName: string, rooms: Classroom[]) => {
    if (!window.confirm(`Are you sure you want to delete the entire block "${blockName}" (${rooms.length} room${rooms.length > 1 ? "s" : ""})?`)) return;
    const ids = rooms.map(r => r.id);
    setDeletingIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => next.add(id));
      return next;
    });
    try {
      for (const room of rooms) {
        await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms/${room.id}`, {
          method: "DELETE",
          headers: getAuthHeaders(),
        });
      }
      fetchClassrooms();
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingIds(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.delete(id));
        return next;
      });
    }
  };

  // Group by block
  const grouped = classrooms.reduce((acc, curr) => {
    if (!acc[curr.block]) acc[curr.block] = [];
    acc[curr.block].push(curr);
    return acc;
  }, {} as Record<string, Classroom[]>);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
          <Plus size={20} className="text-blue-600" />
          Add New Classroom
        </h2>
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <input
            type="text"
            placeholder="Block (e.g. RIC, D-Block)"
            className="px-4 py-2 border rounded-xl"
            value={newRoom.block}
            onChange={e => setNewRoom(prev => ({ ...prev, block: e.target.value }))}
            required
          />
          <input
            type="text"
            placeholder="Room Number (e.g. 101)"
            className="px-4 py-2 border rounded-xl"
            value={newRoom.room_number}
            onChange={e => setNewRoom(prev => ({ ...prev, room_number: e.target.value }))}
            required
          />
          <input
            type="text"
            placeholder="Device ID (e.g. ESP32_01)"
            className="px-4 py-2 border rounded-xl"
            value={newRoom.device_id}
            onChange={e => setNewRoom(prev => ({ ...prev, device_id: e.target.value }))}
          />
          <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-blue-700 transition-colors">
            Save Classroom
          </button>
        </form>
      </div>

      <div className="space-y-6">
        <h2 className="text-xl font-bold text-gray-800">Department Classrooms</h2>
        {loading ? <p>Loading...</p> : Object.keys(grouped).length === 0 ? <p className="text-gray-500 italic">No classrooms added yet.</p> : (
          <div className="grid grid-cols-1 gap-6">
            {Object.entries(grouped).map(([block, rooms]) => (
              <div key={block} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="bg-gray-50 px-6 py-3 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 size={18} className="text-blue-600" />
                    <span className="font-bold text-gray-700">Block: {block}</span>
                    <span className="text-xs text-gray-400 ml-1">({rooms.length} room{rooms.length > 1 ? "s" : ""})</span>
                  </div>
                  <button
                    onClick={() => handleDeleteBlock(block, rooms)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 hover:text-red-700 transition-colors"
                    title={`Delete entire ${block} block`}
                  >
                    <Trash2 size={14} />
                    Delete Block
                  </button>
                </div>
                <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {rooms.map(room => (
                    <div key={room.id} className="group relative p-3 bg-blue-50 rounded-xl border border-blue-100 text-blue-700">
                      <div className="text-center font-bold mb-3">{room.room_number}</div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          aria-label={`Device ID for room ${room.room_number}`}
                          placeholder="ESP32_01"
                          className="min-w-0 flex-1 px-2 py-1.5 text-xs border border-blue-200 rounded-lg bg-white text-gray-700 font-normal"
                          value={deviceDrafts[room.id] || ""}
                          onChange={e => setDeviceDrafts(prev => ({ ...prev, [room.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveDeviceId(room)}
                          disabled={savingDeviceIds.has(room.id)}
                          className="px-2 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                      <button
                        onClick={() => handleDeleteClassroom(room.id, room.room_number)}
                        disabled={deletingIds.has(room.id)}
                        className="absolute -top-2 -right-2 p-1.5 bg-white border border-red-200 rounded-full text-red-400 hover:text-red-600 hover:bg-red-50 shadow-sm opacity-0 group-hover:opacity-100 transition-all disabled:opacity-50"
                        title={`Delete room ${room.room_number}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ManageClassroom;

