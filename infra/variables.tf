variable "region" {
  description = "AWS region for the audio bucket (same region as Polly calls)."
  type        = string
  default     = "us-east-1"
}

variable "assessment_model_id" {
  description = "Bedrock inference profile for the AI assessment."
  type        = string
  default     = "us.anthropic.claude-opus-4-6-v1"
}

variable "assessment_daily_quota" {
  description = "Most assessment requests allowed per day (caps the Bedrock bill)."
  type        = number
  default     = 20
}
