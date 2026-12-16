"use client";

import type { Doctor } from "@prisma/client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useUpdateDoctor } from "@/hooks/use-doctors";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";

interface EditDoctorDialogProps {
  isOpen: boolean;
  onClose: () => void;
  doctor: Doctor | null;
}

function EditDoctorDialog({ doctor, isOpen, onClose }: EditDoctorDialogProps) {
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const updateDoctorMutation = useUpdateDoctor();
  const isSaving = isUploading || updateDoctorMutation.isPending;

  useEffect(() => {
    if (isOpen) {
      setName(doctor?.name ?? "");
      setBio(doctor?.bio ?? "");
      setImageUrl(doctor?.imageUrl ?? "");
      setImageFile(null);
    }
  }, [doctor, isOpen]);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(imageUrl);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile, imageUrl]);

  function handleClose() {
    if (!isSaving) onClose();
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doctor || isSaving) return;
    if (!name.trim()) {
      toast.error("Vui lòng nhập họ tên bác sĩ.");
      return;
    }

    try {
      let uploadedImageUrl = imageUrl;
      if (imageFile) {
        setIsUploading(true);
        const form = new FormData();
        form.append("image", imageFile);
        const response = await fetch("/api/uploads/doctor-image", {
          method: "POST",
          body: form,
        });
        const result = await response.json();
        if (!response.ok || typeof result.imageUrl !== "string") {
          throw new Error(result.error || "Không thể tải ảnh lên.");
        }
        uploadedImageUrl = result.imageUrl;
        setImageUrl(uploadedImageUrl);
        setImageFile(null);
      }
      await updateDoctorMutation.mutateAsync({
        id: doctor.id,
        name: name.trim(),
        bio: bio.trim() || null,
        imageUrl: uploadedImageUrl,
      });
      toast.success("Đã cập nhật hồ sơ bác sĩ.");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể cập nhật hồ sơ bác sĩ.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl rounded-[32px]">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa bác sĩ</DialogTitle>
          <DialogDescription>
            Cập nhật họ tên, ảnh và giới thiệu bác sĩ.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-5">
          <fieldset
            disabled={!doctor || isSaving}
            className="grid gap-5 py-4"
          >
            <div className="space-y-2">
              <Label htmlFor="edit-doctor-name">Họ tên</Label>
              <Input
                id="edit-doctor-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-doctor-image">Ảnh bác sĩ</Label>
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Ảnh bác sĩ xem trước"
                  className="size-24 rounded-2xl object-cover"
                />
              )}
              <Input
                id="edit-doctor-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
                      file.size === 0 || file.size > 5 * 1024 * 1024) {
                    toast.error("Vui lòng chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.");
                    event.target.value = "";
                    return;
                  }
                  setImageFile(file);
                }}
              />
              <p className="text-sm text-muted-foreground">JPG, PNG hoặc WebP, tối đa 5 MB.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-doctor-bio">Giới thiệu</Label>
              <Textarea
                id="edit-doctor-bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="Mô tả bác sĩ..."
                rows={4}
              />
            </div>
          </fieldset>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSaving}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={!doctor || !name.trim() || isSaving}
            >
              {isUploading ? "Đang lưu ảnh và hồ sơ..." : updateDoctorMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default EditDoctorDialog;
