INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('fivem-craft-public-images','fivem-craft-public-images',true,98304,ARRAY['image/png','image/jpeg','image/webp']);
CREATE POLICY fivem_craft_public_images_upload ON storage.objects FOR INSERT TO anon,authenticated
WITH CHECK (bucket_id='fivem-craft-public-images' AND name ~ '^[a-f0-9]{64}\.(png|jpg|webp)$');
