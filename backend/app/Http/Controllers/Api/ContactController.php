<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\ContactFormMail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Log;

class ContactController extends Controller
{
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name'    => 'required|string|max:100',
            'email'   => 'required|email|max:150',
            'subject' => 'required|string|max:100',
            'message' => 'required|string|max:5000',
        ]);

        // Change this to your real email
        $adminEmail = env('CONTACT_EMAIL', 'your-email@example.com');

        try {
            Mail::to($adminEmail)->send(
                new ContactFormMail(
                    $validated['name'],
                    $validated['email'],
                    $validated['subject'],
                    $validated['message']
                )
            );

            return response()->json([
                'message' => 'Message sent successfully.',
            ], 200);
        } catch (\Throwable $e) {
            Log::error('Contact form email failed: ' . $e->getMessage());

            return response()->json([
                'message' => 'Failed to send message. Please try again later.',
            ], 500);
        }
    }
}