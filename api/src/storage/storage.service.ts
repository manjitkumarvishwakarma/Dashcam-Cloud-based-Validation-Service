import { Injectable } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';

@Injectable()
export class StorageService {
  supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  async createSignedUpload(claimCaseId: string, filename: string) {
    const jobLike = crypto.randomUUID();
    const path = `${claimCaseId}/${jobLike}/${filename}`;

    const { data, error } = await this.supabase
      .storage
      .from('claim-videos')
      .createSignedUploadUrl(path);

    if (error) throw error;

    return { video_path: path, signed_url: data.signedUrl, token: data.token };
  }
}