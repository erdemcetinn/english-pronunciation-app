output "audio_bucket" {
  value = aws_s3_bucket.audio.bucket
}

output "audio_base_url" {
  description = "Put this in .env as EXPO_PUBLIC_AUDIO_BASE_URL."
  value       = "https://${aws_cloudfront_distribution.audio.domain_name}"
}

output "assessment_url" {
  description = "Put this in .env as EXPO_PUBLIC_ASSESSMENT_URL."
  value       = "${aws_api_gateway_stage.assessment.invoke_url}/assessment"
}

output "assessment_api_key" {
  description = "Put this in .env as EXPO_PUBLIC_ASSESSMENT_API_KEY (terraform output -raw assessment_api_key)."
  value       = aws_api_gateway_api_key.app.value
  sensitive   = true
}
