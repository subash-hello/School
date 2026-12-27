"use client";

import { useState, useTransition } from "react";
import {
  Calendar,
  Check,
  Paperclip,
  Pin,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { formatDualDate } from "@/lib/bs-date";
import {
  createEventAction,
  createNoticeAction,
  deleteEventAction,
  deleteNoticeAction,
  markNoticeReadAction,
  togglePinNoticeAction,
} from "./actions";

interface NoticeRow {
  id: number;
  title: string;
  body: string;
  attachment_url: string | null;
  audience: string;
  target_class_name: string | null;
  is_pinned: boolean;
  published_date_ad: string;
  expires_at: string | null;
  author_name: string;
  is_read: boolean;
  is_sample: boolean;
}

interface EventRow {
  id: number;
  title: string;
  event_type: string;
  event_date_ad: string;
  end_date_ad: string | null;
  description: string | null;
  is_sample: boolean;
}

export function NoticesClient({
  canManage,
  academicYearId,
  todayAd,
  classes,
  notices,
  events,
}: {
  canManage: boolean;
  academicYearId: number | null;
  todayAd: string;
  classes: Array<{ id: number; name: string }>;
  notices: NoticeRow[];
  events: EventRow[];
}) {
  const [tab, setTab] = useState<"notices" | "events">("notices");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Notice form
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<"all" | "class" | "teachers" | "parents">("all");
  const [targetClassId, setTargetClassId] = useState<number>(classes[0]?.id ?? 0);
  const [isPinned, setIsPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Event form
  const [evTitle, setEvTitle] = useState("");
  const [evType, setEvType] = useState<"holiday" | "exam" | "sports" | "meeting" | "other">("holiday");
  const [evDate, setEvDate] = useState(todayAd);
  const [evEnd, setEvEnd] = useState("");
  const [evDesc, setEvDesc] = useState("");

  async function handleAttachmentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "attachments");
      fd.append("folder", "notices");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) setFeedback({ type: "error", text: data.error ?? "Upload failed" });
      else setAttachmentUrl(data.url);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900">
          Notices &amp; Holiday / Events Calendar
        </h1>
        <p className="text-xs text-slate-600">
          Publish school circulars with attachments, target audiences, pinning, and manage holidays/events.
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("notices")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "notices"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Notice Board ({notices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("events")}
          className={`px-3 py-2 border-b-2 cursor-pointer ${
            tab === "events"
              ? "border-[#1B2A4A] text-[#1B2A4A]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Holiday Calendar &amp; Events ({events.length})
        </button>
      </div>

      {feedback && (
        <div
          className={`p-2.5 text-xs rounded border ${
            feedback.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: NOTICES */}
      {tab === "notices" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {canManage && (
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">Post New Notice</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await createNoticeAction({
                      title,
                      body,
                      attachment_url: attachmentUrl,
                      audience,
                      target_class_id: audience === "class" ? targetClassId : null,
                      is_pinned: isPinned,
                      expires_at: expiresAt || null,
                    });
                    if (res.error) setFeedback({ type: "error", text: res.error });
                    else {
                      setFeedback({ type: "success", text: "Notice posted." });
                      setTitle("");
                      setBody("");
                      setAttachmentUrl(null);
                      setIsPinned(false);
                      setExpiresAt("");
                    }
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Notice Title *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Winter Vacation Notice"
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Full notice details..."
                    className="erp-textarea"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Audience
                    </label>
                    <select
                      value={audience}
                      onChange={(e) =>
                        setAudience(e.target.value as "all" | "class" | "teachers" | "parents")
                      }
                      className="erp-select"
                    >
                      <option value="all">All School</option>
                      <option value="parents">Parents Only</option>
                      <option value="teachers">Teachers Only</option>
                      <option value="class">Specific Class</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Expiry Date (optional)
                    </label>
                    <input
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                </div>
                {audience === "class" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Target Class
                    </label>
                    <select
                      value={targetClassId}
                      onChange={(e) => setTargetClassId(Number(e.target.value))}
                      className="erp-select"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="erp-btn-secondary cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading
                      ? "Uploading..."
                      : attachmentUrl
                        ? "Change Attachment"
                        : "Attach PDF / Photo"}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleAttachmentUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                  {attachmentUrl && (
                    <div className="text-xs text-emerald-700 mt-1">Attachment uploaded.</div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                  />
                  Pin important notice on top
                </label>

                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Publish Notice
                </button>
              </form>
            </div>
          )}

          <div className={`${canManage ? "lg:col-span-2" : "lg:col-span-3"} space-y-2.5`}>
            {notices.length === 0 ? (
              <div className="erp-card p-6 text-center text-xs text-slate-500">
                No notices posted yet.
              </div>
            ) : (
              notices.map((n) => (
                <div
                  key={n.id}
                  className={`erp-card p-4 space-y-2 ${
                    n.is_pinned ? "border-l-4 border-l-[#1B2A4A]" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {n.is_pinned && <Pin className="w-3.5 h-3.5 text-[#1B2A4A]" />}
                        <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                        {!n.is_read && (
                          <span className="px-1.5 py-0.5 text-[0.6875rem] font-bold bg-red-600 text-white rounded">
                            NEW
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 text-[0.6875rem] font-semibold bg-slate-100 border border-slate-300 rounded capitalize">
                          {n.audience === "class"
                            ? `Class: ${n.target_class_name ?? ""}`
                            : n.audience}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Posted: {formatDualDate(n.published_date_ad)} by {n.author_name}
                        {n.expires_at ? ` · Expires: ${formatDualDate(n.expires_at)}` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () => {
                              await markNoticeReadAction(n.id);
                            })
                          }
                          className="erp-btn-secondary py-1 px-2 text-xs"
                        >
                          <Check className="w-3 h-3" />
                          Mark Read
                        </button>
                      )}
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              startTransition(async () => {
                                await togglePinNoticeAction(n.id, !n.is_pinned);
                              })
                            }
                            className="erp-btn-secondary py-1 px-2 text-xs"
                          >
                            {n.is_pinned ? "Unpin" : "Pin"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`Delete notice "${n.title}"?`)) return;
                              startTransition(async () => {
                                await deleteNoticeAction(n.id);
                              });
                            }}
                            className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 whitespace-pre-wrap">{n.body}</p>

                  {n.attachment_url && (
                    <a
                      href={n.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B2A4A] hover:underline"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      View / Download Attachment
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HOLIDAY CALENDAR & EVENTS */}
      {tab === "events" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {canManage && (
            <div className="erp-card p-4 h-fit">
              <h2 className="text-xs font-bold uppercase text-slate-900 mb-3">
                Add Holiday / School Event
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await createEventAction({
                      academic_year_id: academicYearId,
                      title: evTitle,
                      event_type: evType,
                      event_date_ad: evDate,
                      end_date_ad: evEnd || null,
                      description: evDesc,
                    });
                    if (res.error) setFeedback({ type: "error", text: res.error });
                    else {
                      setFeedback({ type: "success", text: "Event added to calendar." });
                      setEvTitle("");
                      setEvDesc("");
                      setEvEnd("");
                    }
                  });
                }}
                className="space-y-2.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Event Title *
                  </label>
                  <input
                    required
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder="e.g. Maghe Sankranti Holiday / Annual Sports Day"
                    className="erp-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={evType}
                    onChange={(e) =>
                      setEvType(
                        e.target.value as "holiday" | "exam" | "sports" | "meeting" | "other"
                      )
                    }
                    className="erp-select"
                  >
                    <option value="holiday">Public / School Holiday</option>
                    <option value="exam">Examination</option>
                    <option value="sports">Sports / ECA Day</option>
                    <option value="meeting">Parent-Teacher Meeting (PTM)</option>
                    <option value="other">Other Event</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={evDate}
                      onChange={(e) => setEvDate(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      End Date (optional)
                    </label>
                    <input
                      type="date"
                      value={evEnd}
                      onChange={(e) => setEvEnd(e.target.value)}
                      className="erp-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={evDesc}
                    onChange={(e) => setEvDesc(e.target.value)}
                    className="erp-textarea"
                  />
                </div>
                <button type="submit" disabled={isPending} className="erp-btn-primary w-full">
                  <Calendar className="w-3.5 h-3.5" />
                  Add Event
                </button>
              </form>
            </div>
          )}

          <div className={`${canManage ? "lg:col-span-2" : "lg:col-span-3"} erp-card overflow-x-auto`}>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Date (BS / AD)</th>
                  <th>Type</th>
                  <th>Event Title</th>
                  <th>Details</th>
                  {canManage && <th className="text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      No holidays or events added yet.
                    </td>
                  </tr>
                ) : (
                  events.map((ev) => (
                    <tr key={ev.id}>
                      <td className="whitespace-nowrap text-xs">
                        {formatDualDate(ev.event_date_ad)}
                        {ev.end_date_ad ? ` to ${formatDualDate(ev.end_date_ad)}` : ""}
                      </td>
                      <td>
                        <span className="px-1.5 py-0.5 text-xs font-semibold bg-slate-100 border border-slate-300 rounded capitalize">
                          {ev.event_type}
                        </span>
                      </td>
                      <td className="font-semibold text-slate-900">{ev.title}</td>
                      <td className="text-xs text-slate-600">{ev.description ?? "—"}</td>
                      {canManage && (
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`Delete event "${ev.title}"?`)) return;
                              startTransition(async () => {
                                await deleteEventAction(ev.id);
                              });
                            }}
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
