<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?php echo $__env->yieldContent('title', 'MindCare'); ?> · MindCare</title>
    <?php echo app('Illuminate\Foundation\Vite')(['resources/css/app.css', 'resources/js/app.js']); ?>
</head>
<body>
<header class="mc-navbar">
    <nav class="navbar navbar-expand-lg" aria-label="Main navigation">
        <div class="container">
            <a class="navbar-brand mc-brand" href="<?php echo e(auth()->check() ? route('dashboard') : route('login')); ?>">MindCare</a>
            <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mindcareNavigation" aria-controls="mindcareNavigation" aria-expanded="false" aria-label="Toggle navigation">
                <span class="navbar-toggler-icon"></span>
            </button>
            <div class="collapse navbar-collapse" id="mindcareNavigation">
                <div class="navbar-nav ms-auto align-items-lg-center gap-lg-2">
                    <?php if(auth()->guard()->check()): ?>
                        <a class="nav-link" href="<?php echo e(route('dashboard')); ?>">Dashboard</a>
                        <a class="nav-link" href="<?php echo e(route('conversations.index')); ?>">Conversations</a>
                        <a class="nav-link" href="<?php echo e(route('settings.privacy')); ?>">Privacy</a>
                        <?php if(auth()->user()->is_admin): ?>
                            <a class="nav-link" href="<?php echo e(route('admin.analytics')); ?>">Admin metrics</a>
                            <a class="nav-link" href="<?php echo e(route('admin.safety-reviews')); ?>">Safety reviews</a>
                            <a class="nav-link" href="<?php echo e(route('admin.logs')); ?>">Application logs</a>
                        <?php endif; ?>
                        <form method="POST" action="<?php echo e(route('logout')); ?>" class="ms-lg-2"><?php echo csrf_field(); ?>
                            <button class="btn btn-outline-success btn-sm" type="submit">Sign out</button>
                        </form>
                    <?php else: ?>
                        <a class="nav-link" href="<?php echo e(route('login')); ?>">Sign in</a>
                        <a class="nav-link" href="<?php echo e(route('register')); ?>">Create account</a>
                    <?php endif; ?>
                </div>
            </div>
        </div>
    </nav>
</header>
<main class="container mc-main">
    <?php if(session('status')): ?><div class="alert alert-success" role="status"><?php echo e(session('status')); ?></div><?php endif; ?>
    <?php if($errors->any()): ?>
        <div class="alert alert-warning" role="alert">
            <strong>Please check the form:</strong>
            <ul><?php $__currentLoopData = $errors->all(); $__env->addLoop($__currentLoopData); foreach($__currentLoopData as $error): $__env->incrementLoopIndices(); $loop = $__env->getLastLoop(); ?><li><?php echo e($error); ?></li><?php endforeach; $__env->popLoop(); $loop = $__env->getLastLoop(); ?></ul>
        </div>
    <?php endif; ?>
    <?php echo $__env->yieldContent('content'); ?>
</main>
<footer class="mc-footer">
    <div class="container">
        <section class="mc-safety-bar" aria-labelledby="mc-safety-title">
            <div>
                <h2 id="mc-safety-title">Need urgent support?</h2>
                <p>MindCare is not an emergency service and cannot provide crisis intervention. If you or someone else is in immediate danger, call your local emergency number now.</p>
            </div>
            <button class="btn btn-danger mc-hotline-button" type="button" data-bs-toggle="modal" data-bs-target="#emergencyResourcesModal" aria-haspopup="dialog">
                Emergency Mental Health Resources &amp; Crisis Hotlines
            </button>
        </section>
        <p class="mc-footer-note">MindCare is an educational wellbeing prototype, not a therapist or emergency service. Do not use it for emergencies.</p>
    </div>
</footer>

<div class="modal fade" id="emergencyResourcesModal" tabindex="-1" aria-labelledby="emergencyResourcesModalLabel" aria-describedby="emergencyResourcesModalDescription" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="emergencyResourcesModalLabel">Emergency Mental Health Resources &amp; Crisis Hotlines</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
                <section class="mc-emergency-guidance" aria-labelledby="immediate-danger-heading">
                    <h3 id="immediate-danger-heading">If there is immediate danger</h3>
                    <p id="emergencyResourcesModalDescription">Call your local emergency number or go to the nearest emergency department. These numbers vary by location:</p>
                    <ul>
                        <li><a href="tel:911">911</a> (Philippines, US and Canada)</li>
                        <li><a href="tel:999">999</a> (UK and some regions)</li>
                        <li><a href="tel:112">112</a> (EU and many countries)</li>
                    </ul>
                    <p>If you can, stay with someone you trust while you seek help. If a number does not work where you are, use your local emergency number.</p>
                </section>

                <h3 class="h5 mt-4">Crisis support by region</h3>
                <section class="mc-hotline-region" aria-labelledby="hotline-philippines">
                    <h4 id="hotline-philippines">Philippines</h4>
                    <ul>
                        <li>NCMH Crisis Hotline:
                            <a href="tel:1553">1553</a>,
                            <a href="tel:+639178998727">0917-899-8727</a>,
                            <a href="tel:+639663514518">0966-351-4518</a>
                        </li>
                        <li>Hopeline Philippines:
                            <a href="tel:+63288044673">(02) 8804-4673</a>,
                            <a href="tel:+639175584673">0917-558-4673</a>
                        </li>
                    </ul>
                </section>
                <section class="mc-hotline-region" aria-labelledby="hotline-north-america">
                    <h4 id="hotline-north-america">US &amp; Canada</h4>
                    <ul>
                        <li>988 Suicide &amp; Crisis Lifeline: <a href="tel:988">call or text 988</a></li>
                        <li>Crisis Text Line: <a href="sms:741741?body=HOME">text HOME to 741741</a></li>
                    </ul>
                </section>
                <section class="mc-hotline-region" aria-labelledby="hotline-uk-europe">
                    <h4 id="hotline-uk-europe">UK &amp; Europe</h4>
                    <ul>
                        <li>NHS: <a href="tel:111">call 111</a> (UK)</li>
                        <li>Samaritans: <a href="tel:116123">call 116 123</a> (UK &amp; Ireland)</li>
                    </ul>
                </section>
                <section class="mc-hotline-region" aria-labelledby="hotline-australia-nz">
                    <h4 id="hotline-australia-nz">Australia &amp; New Zealand</h4>
                    <ul>
                        <li>Lifeline Australia: <a href="tel:131114">call 13 11 14</a></li>
                        <li>1737 (New Zealand): <a href="tel:1737">call 1737</a> or <a href="sms:1737">text 1737</a></li>
                    </ul>
                </section>
                <section class="mc-hotline-region" aria-labelledby="hotline-international">
                    <h4 id="hotline-international">International directories</h4>
                    <ul>
                        <li><a href="https://findahelpline.com/" target="_blank" rel="noopener noreferrer">Find a Helpline</a> — find free, confidential support in your country.</li>
                        <li><a href="https://befrienders.org/" target="_blank" rel="noopener noreferrer">Befrienders Worldwide</a> — find a local emotional support centre.</li>
                    </ul>
                </section>
                <p class="small text-muted mt-4 mb-0">Hotline availability and service details may change. If a listed service is unavailable, contact local emergency services or visit the international directories above.</p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
            </div>
        </div>
    </div>
</div>
</body>
</html>
<?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/layouts/app.blade.php ENDPATH**/ ?>