# AI progress assessment: app -> API Gateway (API key + daily quota) -> Lambda -> Bedrock (Claude).

locals {
  assessment_name = "pronunciation-assessment"
  # The "us." inference profile routes requests across these US regions.
  bedrock_profile_regions = ["us-east-1", "us-east-2", "us-west-2"]
  # API Gateway gives up after 29 s, so the Lambda must finish first.
  assessment_timeout_seconds = 28
}

data "aws_caller_identity" "current" {}

data "archive_file" "assessment" {
  type        = "zip"
  source_dir  = "${path.module}/../lambda/assessment"
  output_path = "${path.module}/.build/assessment.zip"
  excludes    = ["handler.test.mjs", "package-lock.json"]
}

# --- IAM: logs + calling only this one model ---

data "aws_iam_policy_document" "assessment_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "assessment" {
  name               = local.assessment_name
  assume_role_policy = data.aws_iam_policy_document.assessment_assume.json
}

resource "aws_iam_role_policy_attachment" "assessment_logs" {
  role       = aws_iam_role.assessment.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

data "aws_iam_policy_document" "assessment_bedrock" {
  statement {
    actions = ["bedrock:InvokeModel"]
    resources = concat(
      ["arn:aws:bedrock:${var.region}:${data.aws_caller_identity.current.account_id}:inference-profile/${var.assessment_model_id}"],
      [for r in local.bedrock_profile_regions : "arn:aws:bedrock:${r}::foundation-model/${trimprefix(var.assessment_model_id, "us.")}"],
    )
  }
}

resource "aws_iam_role_policy" "assessment_bedrock" {
  name   = "invoke-claude"
  role   = aws_iam_role.assessment.id
  policy = data.aws_iam_policy_document.assessment_bedrock.json
}

# --- Lambda ---

resource "aws_cloudwatch_log_group" "assessment" {
  name              = "/aws/lambda/${local.assessment_name}"
  retention_in_days = 14
}

resource "aws_lambda_function" "assessment" {
  function_name    = local.assessment_name
  role             = aws_iam_role.assessment.arn
  runtime          = "nodejs24.x"
  handler          = "index.handler"
  filename         = data.archive_file.assessment.output_path
  source_code_hash = data.archive_file.assessment.output_base64sha256
  timeout          = local.assessment_timeout_seconds
  memory_size      = 512

  environment {
    variables = { MODEL_ID = var.assessment_model_id }
  }

  depends_on = [aws_cloudwatch_log_group.assessment, aws_iam_role_policy_attachment.assessment_logs]
}

# --- API Gateway: POST /assessment, API key required, hard daily cap ---

resource "aws_api_gateway_rest_api" "assessment" {
  name = local.assessment_name
}

resource "aws_api_gateway_resource" "assessment" {
  rest_api_id = aws_api_gateway_rest_api.assessment.id
  parent_id   = aws_api_gateway_rest_api.assessment.root_resource_id
  path_part   = "assessment"
}

resource "aws_api_gateway_method" "assessment_post" {
  rest_api_id      = aws_api_gateway_rest_api.assessment.id
  resource_id      = aws_api_gateway_resource.assessment.id
  http_method      = "POST"
  authorization    = "NONE"
  api_key_required = true
}

resource "aws_api_gateway_integration" "assessment" {
  rest_api_id             = aws_api_gateway_rest_api.assessment.id
  resource_id             = aws_api_gateway_resource.assessment.id
  http_method             = aws_api_gateway_method.assessment_post.http_method
  type                    = "AWS_PROXY"
  integration_http_method = "POST"
  uri                     = aws_lambda_function.assessment.invoke_arn
}

resource "aws_lambda_permission" "assessment_api" {
  statement_id  = "AllowApiGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.assessment.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.assessment.execution_arn}/*/POST/assessment"
}

resource "aws_api_gateway_deployment" "assessment" {
  rest_api_id = aws_api_gateway_rest_api.assessment.id
  triggers = {
    redeploy = sha1(jsonencode([aws_api_gateway_method.assessment_post, aws_api_gateway_integration.assessment]))
  }
  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_api_gateway_stage" "assessment" {
  rest_api_id   = aws_api_gateway_rest_api.assessment.id
  deployment_id = aws_api_gateway_deployment.assessment.id
  stage_name    = "v1"
}

resource "aws_api_gateway_api_key" "app" {
  name = "${local.assessment_name}-app"
}

resource "aws_api_gateway_usage_plan" "assessment" {
  name = local.assessment_name

  api_stages {
    api_id = aws_api_gateway_rest_api.assessment.id
    stage  = aws_api_gateway_stage.assessment.stage_name
  }

  # The key ships inside the app, so the quota, not the key, is what caps the bill.
  quota_settings {
    limit  = var.assessment_daily_quota
    period = "DAY"
  }

  throttle_settings {
    rate_limit  = 1
    burst_limit = 2
  }
}

resource "aws_api_gateway_usage_plan_key" "app" {
  key_id        = aws_api_gateway_api_key.app.id
  key_type      = "API_KEY"
  usage_plan_id = aws_api_gateway_usage_plan.assessment.id
}
