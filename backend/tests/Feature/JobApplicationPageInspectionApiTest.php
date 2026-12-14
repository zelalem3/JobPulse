<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JobApplicationPageInspectionApiTest extends TestCase
{
    public function test_page_inspection_requires_jobpulse_authentication(): void
    {
        $this->postJson('/api/auto-apply/inspect-page', [
            'page' => $this->inspectionPage(),
        ])->assertUnauthorized();
    }

    public function test_page_inspection_requires_server_configuration(): void
    {
        Config::set('services.openai.api_key', null);
        Sanctum::actingAs((new User)->forceFill(['id' => 1]));

        $this->postJson('/api/auto-apply/inspect-page', [
            'page' => $this->inspectionPage(),
        ])
            ->assertStatus(503)
            ->assertJsonPath('message', 'AI page inspection is not configured on the JobPulse server.');
    }

    public function test_inspection_validates_ids_and_returns_only_allowed_profile_hints(): void
    {
        Config::set('services.openai.api_key', 'test-server-key');
        Http::fake([
            'https://api.openai.com/v1/chat/completions' => Http::response([
                'choices' => [[
                    'message' => [
                        'content' => json_encode([
                            'page_type' => 'application_form',
                            'summary' => 'An application form is visible.',
                            'apply_control_id' => 'control-0',
                            'apply_confidence' => 0.99,
                            'form_id' => 'form-0',
                            'form_confidence' => 0.99,
                            'field_mappings' => [
                                [
                                    'field_id' => 'field-0',
                                    'profile_key' => 'email',
                                    'confidence' => 0.99,
                                ],
                                [
                                    'field_id' => 'field-999',
                                    'profile_key' => 'email',
                                    'confidence' => 1,
                                ],
                                [
                                    'field_id' => 'field-0',
                                    'profile_key' => 'invented_answer',
                                    'confidence' => 1,
                                ],
                            ],
                        ], JSON_THROW_ON_ERROR),
                    ],
                ]],
            ]),
        ]);
        Sanctum::actingAs((new User)->forceFill(['id' => 1]));

        $this->postJson('/api/auto-apply/inspect-page', [
            'page' => $this->inspectionPage(),
        ])
            ->assertOk()
            ->assertJsonPath('analysis.page_type', 'application_form')
            ->assertJsonPath('analysis.apply_control_id', 'control-0')
            ->assertJsonPath('analysis.form_id', 'form-0')
            ->assertJsonCount(1, 'analysis.field_mappings')
            ->assertJsonPath('analysis.field_mappings.0.profile_key', 'email');

        Http::assertSent(function (ClientRequest $request): bool {
            $sentPage = json_decode(
                $request['messages'][1]['content'],
                true,
                512,
                JSON_THROW_ON_ERROR
            );

            return $request->url() === 'https://api.openai.com/v1/chat/completions'
                && $request->hasHeader('Authorization', 'Bearer test-server-key')
                && $sentPage['title'] === 'QA Engineer'
                && ! array_key_exists('profile', $sentPage)
                && ! array_key_exists('resume', $sentPage);
        });
    }

    public function test_inspection_rejects_profile_or_resume_data(): void
    {
        Config::set('services.openai.api_key', 'test-server-key');
        Sanctum::actingAs((new User)->forceFill(['id' => 1]));

        $page = $this->inspectionPage();
        $page['profile'] = ['email' => 'private@example.com'];
        $page['resume'] = 'private-resume-bytes';

        $this->postJson('/api/auto-apply/inspect-page', ['page' => $page])
            ->assertUnprocessable();

        Http::assertNothingSent();
    }

    public function test_inspection_accepts_a_job_page_without_forms_or_controls(): void
    {
        Config::set('services.openai.api_key', 'test-server-key');
        Http::fake([
            'https://api.openai.com/v1/chat/completions' => Http::response([
                'choices' => [[
                    'message' => [
                        'content' => json_encode([
                            'page_type' => 'job_details',
                            'summary' => 'The page has no online form.',
                            'apply_control_id' => null,
                            'apply_confidence' => 0,
                            'form_id' => null,
                            'form_confidence' => 0,
                            'field_mappings' => [],
                        ], JSON_THROW_ON_ERROR),
                    ],
                ]],
            ]),
        ]);
        Sanctum::actingAs((new User)->forceFill(['id' => 1]));

        $page = $this->inspectionPage();
        $page['controls'] = [];
        $page['fields'] = [];
        $page['forms'] = [];

        $this->postJson('/api/auto-apply/inspect-page', ['page' => $page])
            ->assertOk()
            ->assertJsonPath('analysis.page_type', 'job_details')
            ->assertJsonPath('analysis.apply_control_id', null);
    }

    private function inspectionPage(): array
    {
        return [
            'title' => 'QA Engineer',
            'text' => 'Apply for this QA Engineer role.',
            'controls' => [[
                'id' => 'control-0',
                'label' => 'Apply Now',
                'tag' => 'button',
                'disabled' => false,
                'target_blank' => false,
                'form_id' => 'form-0',
            ]],
            'fields' => [[
                'id' => 'field-0',
                'form_id' => 'form-0',
                'label' => 'Email address',
                'type' => 'email',
                'required' => true,
            ]],
            'forms' => [[
                'id' => 'form-0',
                'field_ids' => ['field-0'],
            ]],
        ];
    }
}
