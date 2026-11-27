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
<footer class="mc-footer">MindCare is an educational wellbeing prototype, not a therapist or emergency service. Do not use it for emergencies.</footer>
</body>
</html>
<?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/layouts/app.blade.php ENDPATH**/ ?>